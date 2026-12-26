import fs from "fs";
import jsdom from "jsdom";
import { OPTIONS_T } from "./lib/arguments";
import { DATA_SECTION_TYPE, DataSection, DOM_PARSER_T, MESSAGE_OWNER, MESSAGE_TYPE, MessageContext, META_MATCH, META_PARSER } from "./lib/types";
import path from "path";
import jsyaml from "js-yaml";
import assert from "assert";
import { LogDebug, LogMinimum } from "./lib/global";

// https://www.npmjs.com/package/jsdom

export type FacebookContext = {
    dom: jsdom.JSDOM,
    sConversationName: string | null;
    eConversationNameImage: string | null;
    eConversationOwnerImage: string | null;
    eConversationBase: Element;
    eMessages: NodeListOf<Element> | null;
    jsonCollection: JSON_COLLECTION_DATA;
}

var DOM_PARSER: DOM_PARSER_T = {

    CONVERSATION_NAME: 'div[aria-label*="Conversation with"] a:not([target])[aria-label][tabindex="0"]',
    CONVERSATION_NAME_IMG: 'div[aria-label*="Conversation with"] a:not([target])[tabindex="0"] div.html-div > img',
    CONVERSATION_OWNER_IMG: 'div[aria-label*="Account controls"] div[aria-label*="Your profile"] svg image',
    CONVERSATION_BASE: 'div[aria-label*="Messages in"]',
    CONVERSATION_BASE_MESSAGE_MATCH: ['div'],

    // Contains the message Name[0], Unknown[1], Content|Image[2]
    MESSAGE_BASE: ['div[role="row"][style] div:first-child'],
    MESSSAGE: {
        DATE_TIME: 'div > div * h3',
        CHAT: {
            NAME: ['div > div * h4 > span', 'div > div > span'],
            CONTENT_BASE: 'div > div[data-scope="messages_table"]',
            CONTENT: {
                TEXT: 'img:not([width])[alt="Open photo"],img:not([width])[alt="Original image"], div[dir="auto"]',
                TEXT_REPLY: 'span[dir="auto"] > div > div',
                EMOJI_SPAM: 'span.html-span > img[height="32"]',
                IMAGE: 'img[alt="Open photo"]',
                AUDIO_VIDEO_CALL: 'div[aria-label$=" call"]',

                VIDEO: 'video',
                AUDIO_SAMPLE: 'div[aria-label="Audio scrubber"]',

                UNSENT: 'div[role="presentation"] > span > div > span[dir="auto"] > div',

                ATTACHMENT: 'a[aria-label^="Open attachment"]',
                ATTACHMENT_EXTERN: 'a[href*="attachment_id="]',

                LINK: 'a[target="_blank"], a[href*="ref=facebook_story_share"]'
            }
        }
    }
};



type extract_call = (win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) => boolean;


//const SOURCE_FILE = "../Data/David Shaw/Messenger _ Facebook.htm"
//const GENERATE_FILE = "../Data/debug.html"

const RE_WHITE_SPACE = /\s+/g;

function removeWhiteSpace(v: string) {
    return v.replace(RE_WHITE_SPACE, ' ').trim().replace("\\n", "<br/>");
}



function extractDateTime(eMessage: Element, context: MessageContext) {
    const eDateTime = eMessage.querySelector(DOM_PARSER.MESSSAGE.DATE_TIME);// SUB_PATH_CHAT_MESSAGE_DATE_TIME);
    if (eDateTime === null) {
        //console.info(`Chat message has no Date or Time: ${SUB_PATH_CHAT_MESSAGE_DATE_TIME}`)
        return;
    }

    if (eDateTime.children.length == 0) {
        //console.info(`Chat message has no children (Date or Time): ${SUB_PATH_CHAT_MESSAGE_DATE_TIME}`)
        return;
    }

    // We just extracting the Date and Time as the Day has not changed from previous message
    //

    if (eDateTime.children.length == 1) {
        var tcDateTime = eDateTime.children.item(0)?.textContent;
        assert(tcDateTime);
        context.sDateTime = removeWhiteSpace(tcDateTime.toString());
    } else {
        var tcDate = eDateTime.children.item(0)?.textContent;
        var tcDateTime = eDateTime.children.item(1)?.textContent;
        assert(tcDateTime !== null);
        /*
        if (tcDate === null || tcDate==undefined) {
            console.error(`Chat message has no Date text content: ${SUB_PATH_CHAT_MESSAGE_DATE_TIME}`)
            return;
        }
        if (tcDateTime === null || tcDateTime==undefined) {
            console.error(`Chat message has no Date and Time text content: ${SUB_PATH_CHAT_MESSAGE_DATE_TIME}`)
            return;
        }
            */
        if (tcDate) {
            context.sDate = removeWhiteSpace(tcDate.toString());
            
            //let date = new Date(context.sDate);
            //console.log(`Date: ${date.toISOString()}`);
        }

        if (tcDateTime) {
            context.sDateTime = removeWhiteSpace(tcDateTime.toString());
            //let date = new Date(context.sDateTime);
            //console.log(`Date: ${date.toISOString()}`);
        }
    }
}

function querySelectorArray(e: Element, selectors: Array<string>) {
    for (let i = 0; i < selectors.length; i++) {
        var q = e.querySelector(selectors[i]);
        if (q !== null) {
            //console.log(`Matched: ${selectors[i]}`)
            return q;
        }
    }
    return null;
}

function querySelectorAllArray(e: Element, selectors: Array<string>) {
    for (let i = 0; i < selectors.length; i++) {
        var q = e.querySelectorAll(selectors[i]);
        if (q !== null && q.length) {
            //console.log(`Matched: ${selectors[i]}`)
            return q;
        }
    }
    return null;
}


function extractUserName(eMessageBase: Element, context: MessageContext): boolean {

    // Get Chat User Name

    const eUserName = querySelectorArray(eMessageBase, DOM_PARSER.MESSSAGE.CHAT.NAME);
    if (eUserName === null || eUserName.textContent === null) {
        console.error(`Chat message has no User Name: ${DOM_PARSER.MESSSAGE.CHAT.NAME.join(' | ')}`)
        return false;
    }

    context.sUser = removeWhiteSpace(eUserName.textContent.toString());

    return true;

}


function extractMessageFromNode(win: jsdom.DOMWindow, eMessageText, nSkipStart: number | undefined = undefined, nSkipEnd: number | undefined = undefined) {
    var aMessageText: Array<DataSection> = [];

    var _nSkipBegin: number = nSkipStart || 0;
    var _nSkipEnd: number = nSkipEnd === undefined ? eMessageText.length : eMessageText.length - nSkipEnd;

    eMessageText.forEach((eBaseNode, index: number) => {
        if (index < _nSkipBegin || index >= _nSkipEnd)
            return;

        var src;

        if (eBaseNode.nodeType == win.Node.ELEMENT_NODE) {
            if (eBaseNode.tagName == "IMG") {
                src = eBaseNode.getAttribute('src');
                if (src !== null) {
                    aMessageText.push(new DataSection(DATA_SECTION_TYPE.IMAGE, src, eBaseNode.getAttribute('alt')));
                    aMessageText.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
                }
                return;
            }
            if (eBaseNode.tagName == "VIDEO") {
                src = eBaseNode.getAttribute('src');
                if (src !== null) {
                    aMessageText.push(new DataSection(DATA_SECTION_TYPE.VIDEO, src, eBaseNode.getAttribute('alt')));
                    aMessageText.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
                }
                return;
            }
        }

        var nodes = eBaseNode.childNodes;
        for (var i = 0; i < nodes.length; i++) {
            var eNode = nodes.item(i);
            var eNodeType = eNode.nodeType;
            if (eNodeType == win.Node.ELEMENT_NODE) {
                var e = eNode as Element;
                if (e.tagName && e.tagName == "SPAN") {
                    const eImg = e.querySelector('img');
                    if (eImg !== null) {
                        src = eImg.getAttribute('src');
                        if (src !== null)
                            aMessageText.push(new DataSection(DATA_SECTION_TYPE.EMOJI, src, eImg.getAttribute('alt')));
                    }
                } else if (e.textContent && e.textContent !== null) {
                    var sText: string = e.textContent;
                    if (sText.length) {
                        aMessageText.push(new DataSection(DATA_SECTION_TYPE.STRING, removeWhiteSpace(sText)));
                    }
                }
            } else if (eNodeType == win.Node.TEXT_NODE) {
                var e = eNode as Element;
                if (e.textContent) {
                    var sText: string = e.textContent;
                    if (sText.length) {
                        aMessageText.push(new DataSection(DATA_SECTION_TYPE.STRING, removeWhiteSpace(sText)));
                    }
                }
            }
        }
    })

    return aMessageText;
}


function extractMessage(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext): boolean {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    var eMessageText = eMessageConent.querySelectorAll(DOM_PARSER.MESSSAGE.CHAT.CONTENT.TEXT);
    if (eMessageText.length == 0) {

        var eFineOnlyOne = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.EMOJI_SPAM);
        if (eFineOnlyOne !== null) {

            var eNode = eFineOnlyOne.parentElement;
            while (eNode && eNode.tagName !== "DIV")
                eNode = eNode.parentElement;

            if (eNode && eNode.parentNode?.childNodes)
                eMessageText = eNode.parentNode?.childNodes as NodeListOf<Element>;
        }
    }


    var aMessageText = extractMessageFromNode(win, eMessageText);

    if (aMessageText.length) {
        context.aMessage = aMessageText;

        // Check if this is a reply
        var eMessageTextReply = eMessageConent.querySelectorAll(DOM_PARSER.MESSSAGE.CHAT.CONTENT.TEXT_REPLY);
        if (eMessageTextReply.length) {
            var aMessageTextReply = extractMessageFromNode(win, eMessageTextReply);
            if (aMessageTextReply.length)
                context.aMessageReply = aMessageTextReply;
        }


        return true;
    }

    return false;
}

// User posted images directly in chat
function extractImages(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext): boolean {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageText = eMessageConent.querySelectorAll(DOM_PARSER.MESSSAGE.CHAT.CONTENT.IMAGE);

    var aMessageText: Array<DataSection> = [];

    eMessageText.forEach((eBaseNode) => {

        var eNodeType = eBaseNode.nodeType;
        if (eNodeType == win.Node.ELEMENT_NODE) {
            var e = eBaseNode as Element;
            if (e.tagName == "IMG") {
                const eImg = e;
                if (eImg !== null) {
                    var src = eImg.getAttribute('src');
                    if (src !== null)
                        aMessageText.push(new DataSection(DATA_SECTION_TYPE.IMAGE, src, eImg.getAttribute('alt')));
                }
            }
        }
    })

    if (aMessageText.length) {
        context.aMessage = aMessageText;
        return true;
    }
    return false;
}

// User posted images directly in chat
function extractAudioVideoCall(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageAudioCall = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.AUDIO_VIDEO_CALL);

    var sText = eMessageAudioCall?.textContent
    if (sText !== null && sText !== undefined) {

        sText = removeWhiteSpace(sText);
        var nCall = sText.indexOf('call');
        if (nCall > -1) {
            sText = sText.substring(0, nCall + 4) + ': ' + sText.substring(nCall + 4);
        }
        if (sText.startsWith('Video')) {
            context.aMessage = [new DataSection(DATA_SECTION_TYPE.VIDEO_CALL, sText)]
        } else {
            context.aMessage = [new DataSection(DATA_SECTION_TYPE.AUDIO_CALL, sText)]
        }


        return true;
    }
    return false;

}

// User posted images directly in chat
function extractVideo(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageVideo = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.VIDEO);

    var sVideo = eMessageVideo?.getAttribute("SRC")
    if (sVideo !== null && sVideo !== undefined) {
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.VIDEO, sVideo)]
        return true;
    }
    return false;

}



// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractAudioSample(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext): boolean {
    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageAudioSample = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.AUDIO_SAMPLE);

    if (eMessageAudioSample !== null) {
        var sSampleLength = eMessageAudioSample.parentElement?.parentElement?.textContent ? removeWhiteSpace(eMessageAudioSample.parentElement.parentElement.textContent) : '';
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.AUDIO_SAMPLE, sSampleLength)]
        return true;
    }
    return false;

}


// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractUnsent(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {


    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageUnsent = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.UNSENT);

    if (eMessageUnsent !== null) {
        var sMessage = eMessageUnsent.parentElement?.parentElement?.textContent ? removeWhiteSpace(eMessageUnsent.parentElement.parentElement.textContent) : '';
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.AUDIO_SAMPLE, sMessage)]
        return true;
    }
    return false;

}


// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractAttachment(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageAttachment = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.ATTACHMENT);

    if (eMessageAttachment !== null) {
        var eImg = eMessageAttachment.querySelector('img[alt=""]')

        if (eImg) {
            var eSpans = eMessageAttachment.querySelectorAll('span');

            var aMessageTitle = extractMessageFromNode(win, eSpans, 0, eSpans.length - 1);
            var aMessageText = extractMessageFromNode(win, eSpans, 1, 1);

            if (aMessageText.length) {

                context.aMessage = [new DataSection(DATA_SECTION_TYPE.ATTACHMENT, '')];
                context.aMessage.push(...aMessageTitle);

                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
                var src = eImg.getAttribute('src');
                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.IMAGE, src || ''));

                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
                context.aMessage.push(...aMessageText);

                return true;

            } else {
                context.aMessage = [new DataSection(DATA_SECTION_TYPE.ATTACHMENT, '')];

                if (aMessageTitle.length)
                    context.aMessage.push(...aMessageTitle);

                var src = eImg.getAttribute('src');
                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.IMAGE, src || ''));

                return true;
            }
        } else {
            var href = eMessageAttachment.getAttribute('href');
            context.aMessage = [new DataSection(DATA_SECTION_TYPE.ATTACHMENT, '')];
            context.aMessage.push(new DataSection(DATA_SECTION_TYPE.LINK, href as string, href));
            return true;
        }
    }
    return false;

}

// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractAttachmentExtern(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageAttachment = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.ATTACHMENT_EXTERN);

    if (eMessageAttachment !== null) {

        var eSpans = eMessageAttachment.querySelectorAll('span');

        var eImgs = eMessageAttachment.querySelectorAll('img')

        var aMessageText = extractMessageFromNode(win, eSpans, 0, 0);

        if (aMessageText.length) {

            context.aMessage = [new DataSection(DATA_SECTION_TYPE.ATTACHMENT_EXTERN, '')];
            eImgs.forEach((eImg) => {
                if (!context || !context.aMessage)
                    return;
                var alt = eImg.getAttribute('alt');
                var src = eImg.getAttribute('src');
                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.IMAGE, src || '', alt || null));
                context.aMessage.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
            });
            context.aMessage.push(new DataSection(DATA_SECTION_TYPE.NEW_LINE, ''));
            context.aMessage.push(...aMessageText);



            return true;
        }
    }
    return false;

}

// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractLink(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageLink = eMessageConent.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT.LINK);

    if (eMessageLink !== null) {

        var alt = eMessageLink.textContent;
        var src = eMessageLink.getAttribute('href');
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.LINK, src || '', alt)];

        return true;
    }
    return false;
}


// User created a audio sample (Audio is streamed, it has not been downloaded and unrecoverable as this time)
function extractSVG(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext) {

    //const eMessageImage = eMessageConent.querySelector(SUB_PATH_CHAT_MESSAGE_CONTENT_IMAGE);
    const eMessageSVG = eMessageConent.querySelector('svg');

    if (eMessageSVG !== null) {

        context.aMessage = [new DataSection(DATA_SECTION_TYPE.SVG, eMessageSVG.outerHTML)];

        return true;
    }
    return false;

}


function extractEmptyMessage(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext): boolean {
    const eMessageContent = eMessageConent.querySelectorAll('a, span');

    var aAnyText: Array<string> = new Array;
    eMessageContent.forEach((eNode, i) => {
        if (i > 0) {
            if (eNode.childElementCount == 0) {
                if (eNode.textContent) {
                    aAnyText.push(eNode.textContent);
                }
            }
        }
    });


    if (aAnyText.includes('Attachment unavailable')) {
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.STRING, 'Attachment unavailable')];
        return true;
    }

    if (aAnyText.length == 0) {
        context.aMessage = [new DataSection(DATA_SECTION_TYPE.EMPTY, '')];
        return true;
    }

    return false;
}


const extract_call_list: Array<extract_call> = [
    extractAudioVideoCall,
    extractUnsent,
    extractMessage,
    extractVideo,
    extractImages,
    extractAudioSample,
    extractAttachment,
    extractAttachmentExtern,
    extractLink,
    extractSVG,
    extractEmptyMessage//,
    //unknownMessage
];


/**
 * Load Yaml Config Parser
 */
const PARSER_YAML = path.join(__dirname, "..", "..", "parser.yaml");
export function LoadParser(options: OPTIONS_T): boolean {

    LogDebug(`Loading Parser ${PARSER_YAML}...`);

    var yamlData;
    try {
        yamlData = fs.readFileSync(PARSER_YAML, 'utf8');
        LogDebug(`Parsing Config`);

    } catch (e) {
        console.error(`Failed to read ${PARSER_YAML}, using defaults`);
        return true;
    }

    try {

        const data = jsyaml.load(yamlData, {
            //filename: "parser.yaml"
        }) as DOM_PARSER_T;

        DOM_PARSER = data;

        //console.log(data);
    } catch (e) {
        console.error(e);
        return false;
    }

    LogDebug(`Success...`);
    return true;
}

function getImageSrc(elm: Element) {

    var src = elm.getAttribute('src')
    if (src === null)
        src = elm.getAttribute('xlink:href')

    return src ? decodeURIComponent(src) : null
}

type SCRIPT_JSON_CurrentUserInitialData = {
    ACCOUNT_ID?: string,
    USER_ID?: string,
    NAME?: string,
    SHORT_NAME?: string,
    IS_BUSINESS_PERSON_ACCOUNT?: boolean,
    HAS_SECONDARY_BUSINESS_PERSON?: boolean,
    IS_FACEBOOK_WORK_ACCOUNT?: boolean,
    IS_INSTAGRAM_BUSINESS_PERSON?: boolean,
    IS_MESSENGER_ONLY_USER?: boolean,
    IS_DEACTIVATED_ALLOWED_ON_MESSENGER?: boolean,
    IS_MESSENGER_CALL_GUEST_USER?: boolean,
    IS_WORK_MESSENGER_CALL_GUEST_USER?: boolean,
    IS_WORKROOMS_USER?: boolean,
    APP_ID?: string,
    IS_BUSINESS_DOMAIN?: boolean
}

/*
type SCRIPT_JSON_AsyncData = [
    string,// unique key
    {

    }
]
*/

type SCRIPT_JSON_DEFINE = [
    string, // Name
    [string], // view names
    SCRIPT_JSON_CurrentUserInitialData | null,
    number, // security content length
]

type SCRIPT_JSON_BBOX = {
    define?: SCRIPT_JSON_DEFINE[]
    instances?: []
    require?: SCRIPT_JSON_REQUIRE[]
}

type SCRIPT_JSON_SCHEDULED_SERVER_JS = SCRIPT_JSON_BBOX[]

type SCRIPT_JSON_REQUIRE = [
    "CurrentUserInitialData" | "ScheduledServerJS" | "require", // [0] Function
    string | null, // [1] // Action next | unblock | thatReturns
    string | null, // [2] //  Function Permissions[] RequireDeferredReference
    SCRIPT_JSON_SCHEDULED_SERVER_JS | SCRIPT_JSON_REQUIRE | null // [3] Function Arguments
]

type SCRIPT_JSON = {
    require?: Array<SCRIPT_JSON_REQUIRE>
}

export type JSON_COLLECTION_DATA_USER = {
    account_id?: string;
    user_id?: string;
    name?: string;
    short_name?: string;
}

export type JSON_COLLECTION_DATA = {
    user: JSON_COLLECTION_DATA_USER
}

function json_get_CurrentUserInitialData(obj: SCRIPT_JSON_CurrentUserInitialData, json_collection: JSON_COLLECTION_DATA) {

    if (obj.ACCOUNT_ID) {
        json_collection.user.account_id = obj.ACCOUNT_ID
    }

    if (obj.USER_ID) {
        json_collection.user.user_id = obj.USER_ID
    }

    if (obj.NAME) {
        json_collection.user.name = obj.NAME
    }

    if (obj.SHORT_NAME) {
        json_collection.user.short_name = obj.SHORT_NAME
    }
}

function json_enter_require(requires: SCRIPT_JSON_REQUIRE[], json_collection: JSON_COLLECTION_DATA) {

    for (let require of requires) {
        if (require.length > 3) {

            const functionName = require[0]
            if (functionName == "require") {
                json_enter_require(require[3] as SCRIPT_JSON_REQUIRE[], json_collection)
            }
            else if (functionName == "CurrentUserInitialData") {
                json_get_CurrentUserInitialData(require[3] as SCRIPT_JSON_CurrentUserInitialData, json_collection)
            } else if (typeof require[3] == "object") {
                json_enter_object(require[3] as Object, json_collection)
            }

        }
    }

}


function json_enter_define(defines: SCRIPT_JSON_DEFINE[], json_collection: JSON_COLLECTION_DATA) {

    for (let define of defines) {
        if (define.length > 3) {

            const functionName = define[0]
            /*if (functionName == "require") {
                json_enter_require(require[3] as SCRIPT_JSON_REQUIRE[], json_collection)
            }
            else*/
            if (functionName == "CurrentUserInitialData") {
                json_get_CurrentUserInitialData(define[2] as SCRIPT_JSON_CurrentUserInitialData, json_collection)
            }/* else if( typeof require[3] == "object")
            {
               json_enter_object(require[3] as Object, json_collection)
            }*/

        }
    }

}

function json_enter_object(obj: Object, json_collection: JSON_COLLECTION_DATA) {

    if (Array.isArray(obj)) {
        for (let obj2 of obj) {
            json_enter_object(obj2, json_collection)
        }
        return;
    }

    if (typeof obj !== "object") {
        return;
    }

    if (obj["__bbox"] !== undefined) {
        const bbox = obj["__bbox"] as SCRIPT_JSON_BBOX
        if (bbox.require) {
            json_enter_require(bbox.require, json_collection)
        }
        if (bbox.define) {
            json_enter_define(bbox.define, json_collection)
        }
    }
    else if (obj["require"] !== undefined) {
        json_enter_require(obj["require"] as SCRIPT_JSON_REQUIRE[], json_collection)
    }
}

export async function LoadFacebookHTML(options: OPTIONS_T, sourceIndex: number): Promise<FacebookContext | undefined> {

    if (sourceIndex >= options.sources.length)
        return undefined;

    const sourceDocument = options.sources[sourceIndex];

    LogMinimum(`Loading and Parsing ${sourceDocument}...`);

    const dom = new jsdom.JSDOM(fs.readFileSync(sourceDocument, 'utf8').toString());

    LogMinimum(`Document Loaded`);

    const eConversationName = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_NAME);
    if (eConversationName === null) {
        console.error(`Unable to locate chat conversation name: ${DOM_PARSER.CONVERSATION_NAME}`)
        return;
    }

    const eConversationNameImage = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_NAME_IMG);
    if (eConversationNameImage === null) {
        console.error(`Unable to locate chat image for: ${eConversationName}`)
        return;
    }

    const eOwnerNameImage = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_OWNER_IMG);
    if (eOwnerNameImage === null) {
        console.error(`Unable to locate chat owner image`)
        return;
    }

    const eConversationBase = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_BASE);
    if (eConversationBase === null) {
        console.error(`Unable to locate chat base: ${DOM_PARSER.CONVERSATION_BASE}`)
        return;
    }

    const messages = querySelectorAllArray(eConversationBase, DOM_PARSER.CONVERSATION_BASE_MESSAGE_MATCH);

    // DEBUG - Dump all JSON
    var json_collection: JSON_COLLECTION_DATA = { user: {} }
    const json_list = querySelectorAllArray(dom.window.document.body, ["script[type=\"application/json\"]"]);
    if (json_list) {
        //let json_index: number = 0;
        for (let json_e of json_list) {
            try {
                var script_json = JSON.parse(json_e.textContent) as Object

                json_enter_object(script_json, json_collection)

                //let obj_keys = Object.keys(script_json)

                //for (let obj_prop of obj_keys) {
                //json_enter_object(script_json[obj_prop], json_collection)

                //if (base.require) {
                //json_enter_require(base.require, json_collection)
                //}
                //}


                //var json_file = options.output + `.extracted.${json_index}.json`
                //fs.writeFileSync(json_file, JSON.stringify(script_json, null, 4))
                //json_index++;
            } catch (e) {

            }

        }
    }

    return {
        dom: dom,
        //sConversationName: eConversationName.getAttribute('aria-label'), // not always available
        sConversationName: eConversationName.textContent,
        eConversationNameImage: getImageSrc(eConversationNameImage),
        eConversationOwnerImage: getImageSrc(eOwnerNameImage),

        eConversationBase: eConversationBase,
        eMessages: messages,
        jsonCollection: json_collection
    };

}


export function ProcessFacebook(options: OPTIONS_T, contenxt: FacebookContext, nContextIndex: number): MessageContext[] {
    const { eMessages, dom } = contenxt;

    const messageStack: MessageContext[] = [];

    if (!eMessages)
        return messageStack;

    try {

        //eChatBase.matches().

        //var eMessages =  eChatBase.querySelectorAll(SUB_PATH_CHAT_MESSAGE_LIST);


        //if (options.log >= LOG_LEVEL.DEBUG) {
        //console.log(`Generating Results from ${options._offset} to ${endNodeIndex}`);
        //}


        let index = 0;

        for (const eMsgChild of eMessages) {

            //if (eMsgChild == null || !eMsgChild.matches(DOM_PARSER.CONVERSATION_BASE_MESSAGE_MATCH)) {
            //    continue;
            //}

            var message: MessageContext = new MessageContext(nContextIndex);
            message.index = index++;

            //const eMessageRoot = eMsgChild;
            //const eMessageBase = eMessageRoot.querySelector(DOM_PARSER.MESSAGE_BASE);
            const eMessageBase = querySelectorArray(eMsgChild, DOM_PARSER.MESSAGE_BASE);
            if (eMessageBase === null) {
                const eInnerEmpty = eMsgChild.querySelector('div > div > span > div');
                if (eInnerEmpty) {
                    var innerText = eInnerEmpty.textContent
                    var ii;
                    const theme_change = 'changed the theme to';
                    if (innerText && ((ii = innerText.indexOf(theme_change)) > 0)) {
                        LogDebug(`Ignoring Theme Changed Log (${index}): ${innerText.substring(ii + 1 + theme_change.length)}`)
                        continue;
                    }

                    const can_call_each_other = 'You can now call each other';
                    if (innerText && innerText.indexOf(can_call_each_other) >= 0) {
                        LogDebug(`Ignoring can call each other status (${index}): ${innerText}`)
                        continue;
                    }

                }

                console.error(`Chat message has no base (${index}): ${DOM_PARSER.MESSAGE_BASE}`)
                console.log(eMsgChild.outerHTML);
                return [];
            }

            if (!extractUserName(eMessageBase, message)) {
                continue;
            }

            if (message.sUser?.startsWith('Messenger upgraded the security')) {
                message.aMessage = [new DataSection(DATA_SECTION_TYPE.SECURITY_UPGRADE, message.sUser)]
                message.sUser = undefined
                //iGenerator.WriteMessage(message, messagePrev)
                messageStack.push(message);
                continue;
            }

            // Extract the message data 
            const eMessageConent = eMessageBase.querySelector(DOM_PARSER.MESSSAGE.CHAT.CONTENT_BASE);
            if (eMessageConent === null) {
                console.error(`Chat message has content: ${DOM_PARSER.MESSSAGE.CHAT.CONTENT_BASE}`)
                continue
            }

            try {

                message.type = MESSAGE_TYPE.NORMAL;
                message.owner = MESSAGE_OWNER.THEM;

                if (message.sUser) {
                    var ii;

                    if (message.sUser == META_PARSER.cv_you_sent) {
                        message.sUser = 'You';
                    }
                    else if ((ii = message.sUser.indexOf(' forwarded a')) > 0) {
                        message.sUser = message.sUser.substring(0, ii);
                        message.type = MESSAGE_TYPE.FORWARDED;
                    }
                    else if ((ii = message.sUser.indexOf(META_PARSER.cv_they_forwarded)) > 0) {
                        message.sUser = message.sUser.substring(0, ii);
                        message.type = MESSAGE_TYPE.FORWARDED;
                    }
                    else if (message.sUser.startsWith(META_PARSER.cv_you_replied_to)) {

                        var res = message.sUser.match(META_MATCH.you_replied_to_feature);
                        if (res && res.groups) {
                            message.sTagged = res.groups.name;
                            message.sUser = 'You';
                        } else {
                            message.sTagged = message.sUser.substring(META_PARSER.cv_you_replied_to.length);
                            message.sUser = 'You';
                        }
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(META_PARSER.cv_replied_to_you)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - META_PARSER.cv_replied_to_you.length);
                        message.sTagged = 'You';
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(META_PARSER.cv_replied_to_themselves)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - META_PARSER.cv_replied_to_themselves.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(META_PARSER.cv_shared_a_story)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - META_PARSER.cv_shared_a_story.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(META_PARSER.cv_replied_to_your_note)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - META_PARSER.cv_replied_to_your_note.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser == 'Edited') {
                        message.sUser = 'You'
                        message.sTagged = 'Edited';
                        message.type = MESSAGE_TYPE.NORMAL;
                    }
                    else {
                        var res = message.sUser.match(META_MATCH.you_tagged_them_in_post);
                        if (res && res.groups) {
                            message.sTagged = res.groups.name;
                            message.sUser = 'You';
                            message.type = MESSAGE_TYPE.TAGGED;
                        }
                    }

                    message.sUser = removeWhiteSpace(message.sUser);
                    if (message.sTagged)
                        message.sTagged = removeWhiteSpace(message.sTagged);
                    message.owner = message.sUser == 'You' ? MESSAGE_OWNER.YOU : MESSAGE_OWNER.THEM;
                }


                var c = 0;
                for (; c < extract_call_list.length; c++) {
                    if (extract_call_list[c](dom.window, eMessageConent, message))
                        break;
                }

                if (c === extract_call_list.length) {

                    if (message.sUser) {
                        /*
                        if (message.sUser.indexOf(' forwarded a') > 0) {
                            if (options.verbose) {
                                console.log(`Ignoring forward post (${i}): ${message.sUser}`)
                            }
                            continue;
                        }
                        if (message.sUser.startsWith('You tagged ') ||
                            message.sUser.indexOf('tagged you ') > 0) {
                            if (options.verbose) {
                                console.log(`Ignoring taged post (${i}): ${message.sUser}`)
                            }
                            continue;
                        }
                            */
                        if (message.type == MESSAGE_TYPE.TAGGED && !message.aMessage) {

                            message.aMessage = [new DataSection(DATA_SECTION_TYPE.STRING, 'You Tagged: ' + message.sTagged)]
                            continue;
                        }

                    }

                    console.error(`Chat message has unknown content (${message.index})`)
                    console.log(eMessageConent.outerHTML);
                } else {
                    // Username Cleanup
                    if (message.sUser) {

                        var res = message.sUser.match(META_MATCH.you_tagged_them_in_post);
                        if (res && res.groups) {
                            message.sTagged = res.groups.name;
                            message.sUser = 'You tagged';
                        }
                        /*
                        if (message.sUser.indexOf(' forwarded a') > 0) {
                            if (options.verbose) {
                                console.log(`Ignoring forward post (${i}): ${message.sUser}`)
                            }
                            continue;
                        }

                        if (message.sUser.startsWith('You tagged ') ||
                            message.sUser.indexOf('tagged you ') > 0) {
                            if (options.verbose) {
                                console.log(`Ignoring taged post (${i}): ${message.sUser}`)
                            }
                            continue;
                        }*/
                    }
                }

            } catch (e) {
                console.error(e);
            }

            extractDateTime(eMsgChild, message);
            /*
            if (!extractAudioVideoCall(dom.window, eMessageConent, message))
                if (!extractUnsent(dom.window, eMessageConent, message))
                    if (!extractMessage(dom.window, eMessageConent, message))
                        if (!extractVideo(dom.window, eMessageConent, message))
                            if (!extractImages(dom.window, eMessageConent, message))
                                if (!extractAudioSample(dom.window, eMessageConent, message))
                                    if (!extractAttachment(dom.window, eMessageConent, message))
                                        if (!extractAttachmentExtern(dom.window, eMessageConent, message)) {
                                            console.error(`Chat message has unknown content (${i})`)
                                            console.log(eMessageConent.outerHTML);
                                        }
                                            */




            //iGenerator.WriteMessage(message, messagePrev);
            messageStack.push(message);
        }

    } catch (e) {
        console.error(e);
    }

    return messageStack;
}