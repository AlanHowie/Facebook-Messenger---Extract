import path from "path"
import fs from "fs"
import jsdom from "jsdom";
import assert from "assert";
import { DATA_SECTION_TYPE, DataSection, DOM_PARSER_T, GLOBALS, LOG_LEVEL, match, MESSAGE_OWNER, MESSAGE_TYPE, MessageContext, parse, STATIC } from "./lib/types";
import { HTMLGenerator } from "./lib/generator/html-generator";

// https://www.npmjs.com/package/jsdom
const { JSDOM } = jsdom;

import { IGenerator } from "./lib/generator/igenerator";
import { ConsoleGenerator } from "./lib/generator/console-generator";
import jsyaml from "js-yaml"
import { parseCmdline, OPTIONS_T } from "./lib/arguments";
import { JSONGenerator } from "./lib/generator/json-generator";

const PARSER_YAML = path.join(__dirname, "..", "..", "parser.yaml");
var options: OPTIONS_T;

var DOM_PARSER: DOM_PARSER_T = {

    CONVERSATION_NAME: 'div[aria-label*="Conversation with"] a:not([target])[aria-label][tabindex="0"]',
    CONVERSATION_BASE: 'div[aria-label*="Messages in"]',
    CONVERSATION_BASE_MESSAGE_MATCH: 'div',

    // Contains the message Name[0], Unknown[1], Content|Image[2]
    MESSAGE_BASE: 'div[role="row"][style] div:first-child ',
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

/*
//const PATH_CHAT_BASE =  'div[aria-label*="Messages in"] > div > div > div > div[role="gridcell"][tabindex="-1"]'
const PATH_CHAT_BASE = 'div[aria-label*="Messages in"]'
const MATCH_CHAT_MESSAGE_LIST = 'div'

// This contains 1 or 2 div elements that hold (Full Date[0] and Date Time[1]) or just the (Date Time at [0])
const SUB_PATH_CHAT_MESSAGE_DATE_TIME = 'div > div * h3'

// Contains the message Name[0], Unknown[1], Content|Image[2]
const SUB_PATH_CHAT_MESSAGE_BASE = 'div[role="row"][style] div:first-child '
const SUB_PATH_CHAT_MESSAGE_BASE_NAME_1 = 'div > div * h4 > span'
const SUB_PATH_CHAT_MESSAGE_BASE_NAME_2 = 'div > div > span'
const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT = 'div > div[data-scope="messages_table"]'

//const SUB_PATH_CHAT_MESSAGE_CONTENT_TEXT = 'div[2] > div[1] span > div > div[dir="auto"]'
const SUB_PATH_CHAT_MESSAGE_CONTENT_TEXT = 'div[dir="auto"]'
const SUB_PATH_CHAT_MESSAGE_CONTENT_EMOJI_SPAM = 'span.html-span > img[height="32"]'
//const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT_IMAGE = 'a * img'
const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT_IMAGE = 'img[alt="Open photo"]'
const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT_AUDIO_CALL = 'div[aria-label$=" call"]'

const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT_VIDEO = 'video';
const SUB_PATH_CHAT_MESSAGE_BASE_CONTENT_AUDIO_SAMPLE = 'div[aria-label="Audio scrubber"]';
//const PATH_CHAT_DATE_HEADER =  'div[aria-label*="Messages in"] > div > div > div > div[role="gridcell"][tabindex="-1"]'

const SUB_PATH_CHAT_MESSAGE_CONTENT_UNSENT = 'div[role="presentation"] > span > div > span[dir="auto"] > div'

*/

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
        if (q !== null)
            return q;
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
/*
function unknownMessage(win: jsdom.DOMWindow, eMessageConent: Element, context: MessageContext): boolean {
    console.error(`Chat message has unknown content (${context.index})`)
    console.log(eMessageConent.outerHTML);
    return false;
}
*/
function loadParser(): boolean {

    if (options.log >= LOG_LEVEL.DEBUG) {
        console.debug(`Loading Parser ${PARSER_YAML}...`);
    }

    var yamlData;
    try {
        yamlData = fs.readFileSync(PARSER_YAML, 'utf8');
        if (options.log >= LOG_LEVEL.DEBUG) {
            console.debug(`Parsing Config`);
        }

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

    if (options.log >= LOG_LEVEL.DEBUG) {
        console.debug(`Success...`);
    }
    return true;
}

// Main

function on_generator_complete() {
    console.info('End');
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

async function main() {

    options = await parseCmdline();

    GLOBALS.IS_LIVE_RELOAD = options.live;
    GLOBALS.IS_DEBUG = options.debug;

    /*
     fs.writeFileSync('./src/episode.json',  JSON.stringify(result_episodes, null, 4));
     */

    if (options.log >= LOG_LEVEL.MIN) {
        console.log(STATIC.APP + ' ' + STATIC.VERSION)
        console.log(STATIC.DESC);
    }

    if (!loadParser())
        return;

    var sourceParsedPath = path.parse(options.source);
    const sourceDir = path.resolve(sourceParsedPath.dir) + path.sep;
    const genDir = path.resolve(path.parse(options.output).dir) + path.sep;
    var resolved = path.relative(genDir, sourceDir) + path.sep;

    if (options.log >= LOG_LEVEL.MIN) {
        console.log(`Loading and Parsing ${options.source}...`);
    }

    var html = fs.readFileSync(options.source, 'utf8');
    const dom = new JSDOM(html.toString());
    html = ''; // free up memory

    if (options.log >= LOG_LEVEL.MIN) {
        console.log(`Document Loaded`);
    }

    //const xhtml = serialize(dom);


    const eConversationName = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_NAME);
    if (eConversationName === null) {
        console.error(`Unable to locate chat conversation name: ${DOM_PARSER.CONVERSATION_NAME}`)
        return;
    }


    const eConversationBase = await dom.window.document.querySelector(DOM_PARSER.CONVERSATION_BASE);
    if (eConversationBase === null) {
        console.error(`Unable to locate chat base: ${DOM_PARSER.CONVERSATION_BASE}`)
        return;
    }


    var sConversationName: string | null = eConversationName.getAttribute('aria-label');
    var sTitle;

    if (sConversationName === null) {
        sConversationName = sourceParsedPath.dir.substring(sourceParsedPath.dir.lastIndexOf('/') + 1)
        sTitle = sConversationName + + '/' + sourceParsedPath.base;
    } else {
        sTitle = 'Conversation with: ' + sConversationName;
    }

    var iGenerator: IGenerator;

    if (options.generator == 'html') {
        if (options.log >= LOG_LEVEL.MIN) {
            console.log(`Generating HTML: ` + options.output)
        }
        iGenerator = new HTMLGenerator({
            filename: options.output,
            sourcepath: resolved,
            log: options.log,
            title: sTitle,
            conversation_name: sConversationName,
            on_complete: on_generator_complete
        });
    } else if (options.generator == 'json') {
        if (options.log >= LOG_LEVEL.MIN) {
            console.log(`Generating JSON: ` + options.output)
        }
        iGenerator = new JSONGenerator({
            filename: options.output,
            sourcepath: sourceParsedPath.dir,
            log: options.log,
            title: sTitle,
            conversation_name: sConversationName,
            on_complete: on_generator_complete
        });
    } else {
        if (options.log >= LOG_LEVEL.MIN) {
            console.log(`Logging to Console`)
        }
        iGenerator = new ConsoleGenerator(on_generator_complete);
    }


    iGenerator.WriteHead();

    var messagePrev: MessageContext = new MessageContext;
    try {

        //eChatBase.matches().

        //var eMessages =  eChatBase.querySelectorAll(SUB_PATH_CHAT_MESSAGE_LIST);

        var endNodeIndex = options.count > 0 ? Math.min(eConversationBase.children.length, options.offset + options.count) : eConversationBase.children.length;

        if (options.log >= LOG_LEVEL.DEBUG) {
            console.log(`Generating Results from ${options.offset} to ${endNodeIndex}`);
        }


        for (var i = options.offset; i < endNodeIndex; i++) {

            const eChild = eConversationBase.children.item(i);
            if (eChild == null || !eChild.matches(DOM_PARSER.CONVERSATION_BASE_MESSAGE_MATCH)) {
                continue;
            }

            var message: MessageContext = new MessageContext;
            message.index = i;

            const eMessageRoot = eChild;
            const eMessageBase = eMessageRoot.querySelector(DOM_PARSER.MESSAGE_BASE);
            if (eMessageBase === null) {
                const eInnerEmpty = eMessageRoot.querySelector('div > div > span > div');
                if (eInnerEmpty) {
                    var innerText = eInnerEmpty.textContent
                    var ii;
                    const theme_change = 'changed the theme to';
                    if (innerText && ((ii = innerText.indexOf(theme_change)) > 0)) {
                        if (options.log >= LOG_LEVEL.DEBUG) {
                            console.log(`Ignoring Theme Changed Log (${i}): ${innerText.substring(ii + 1 + theme_change.length)}`)
                        }
                        continue;
                    }

                    const can_call_each_other = 'You can now call each other';
                    if (innerText && innerText.indexOf(can_call_each_other) >= 0) {
                        if (options.log >= LOG_LEVEL.DEBUG) {
                            console.log(`Ignoring can call each other status (${i}): ${innerText}`)
                        }
                        continue;
                    }

                }

                console.error(`Chat message has no base (${i}): ${DOM_PARSER.MESSAGE_BASE}`)
                console.log(eChild.outerHTML);
                return;
            }

            if (!extractUserName(eMessageBase, message)) {
                continue;
            }

            if (message.sUser?.startsWith('Messenger upgraded the security')) {
                message.aMessage = [new DataSection(DATA_SECTION_TYPE.SECURITY_UPGRADE, message.sUser)]
                message.sUser = undefined
                iGenerator.WriteMessage(message, messagePrev)
                messagePrev = message;
                continue;
            }
            /*
                        if (message.sUser) {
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
                        }
            */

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

                    if (message.sUser == parse.cv_you_sent) {
                        message.sUser = 'You';
                    }
                    else if ((ii = message.sUser.indexOf(' forwarded a')) > 0) {
                        message.sUser = message.sUser.substring(0, ii);
                        message.type = MESSAGE_TYPE.FORWARDED;
                    }
                    else if ((ii = message.sUser.indexOf(parse.cv_they_forwarded)) > 0) {
                        message.sUser = message.sUser.substring(0, ii);
                        message.type = MESSAGE_TYPE.FORWARDED;
                    }
                    else if (message.sUser.startsWith(parse.cv_you_replied_to)) {

                        var res = message.sUser.match(match.you_replied_to_feature);
                        if (res && res.groups) {
                            message.sTagged = res.groups.name;
                            message.sUser = 'You';
                        } else {
                            message.sTagged = message.sUser.substring(parse.cv_you_replied_to.length);
                            message.sUser = 'You';
                        }
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(parse.cv_replied_to_you)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - parse.cv_replied_to_you.length);
                        message.sTagged = 'You';
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(parse.cv_replied_to_themselves)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - parse.cv_replied_to_themselves.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(parse.cv_shared_a_story)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - parse.cv_shared_a_story.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser.endsWith(parse.cv_replied_to_your_note)) {
                        message.sUser = message.sUser.substring(0, message.sUser.length - parse.cv_replied_to_your_note.length);
                        message.type = MESSAGE_TYPE.REPLIED;
                    }
                    else if (message.sUser == 'Edited') {
                        message.sUser = 'You'
                        message.sTagged = 'Edited';
                        message.type = MESSAGE_TYPE.NORMAL;
                    }
                    else {
                        var res = message.sUser.match(match.you_tagged_them_in_post);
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

                        var res = message.sUser.match(match.you_tagged_them_in_post);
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

            extractDateTime(eMessageRoot, message);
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




            iGenerator.WriteMessage(message, messagePrev);
            messagePrev = message;
        }

    } catch (e) {
        console.error(e);
    }

    iGenerator.WriteFoot();

}

main();
