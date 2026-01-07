export const STATIC = {
    APP: 'FBMExtractor',
    DESC: 'Extracts Facebook Messenger Conversions from saved Messenger HTML Document Pages (Save As Complete Webpage)',
    VERSION: '0.2v',
    AUTHOR: 'Alan Howie',
    DATE: new Date().toISOString().
        replace(/T/, ' ').      // replace T with a space
        replace(/\..+/, '')     // delete the dot and everything after
}

type GLOBALS_T = {
    IS_LIVE_RELOAD: boolean;
    IS_DEBUG: boolean;
}
export var GLOBALS: GLOBALS_T = {
    IS_LIVE_RELOAD: false,
    IS_DEBUG: false
}

export enum LOG_LEVEL {
    NONE = -1,
    MIN,
    BASIC,
    DEBUG
}

export namespace parse {
    export const cv_you_replied_to = 'You replied to';
    export const cv_you_sent = 'You sent';
    export const cv_you_forwarded = 'You forwarded';
    export const cv_replied_to_you = 'replied to you';
    export const cv_replied_to_themselves = 'replied to themselves';
    export const cv_they_forwarded = ' forwarded';
    export const cv_shared_a_story = ' shared a story';
    export const cv_replied_to_your_note = ' replied to your note';
}

export namespace match {
    export const you_tagged_them_in_post = /(?:You tagged\s)(?<name>.*)(?:in your post)/;
    export const you_replied_to_feature = /(?:You\sreplied\sto\s)(?<name>.*)(?:\'s\sfeatured\scollection\sFeatured)/;
}

export const DATA_SECTION_TYPE = {
    STRING: 'str',
    EMOJI: 'emoj',
    IMAGE: 'img',
    AUDIO_CALL: 'ac',
    VIDEO_CALL: 'vc',
    AUDIO_SAMPLE: 'as',
    VIDEO: 'v',
    SECURITY_UPGRADE: 'su',
    ATTACHMENT: 'a',
    ATTACHMENT_EXTERN: 'ae',
    NEW_LINE: 'nl',
    LINK: 'link',
    SVG: 'svg',
    EMPTY: 'empty'
}

export type DATA_SECTION_TYPE = typeof DATA_SECTION_TYPE[keyof typeof DATA_SECTION_TYPE];

export class DataSection {
    eType: DATA_SECTION_TYPE;
    sData: string;
    sAlt?: string;
    constructor(eType_: DATA_SECTION_TYPE, sData_: string, sAlt_: string | undefined | null = undefined) {
        this.eType = eType_;
        this.sData = sData_;
        if (sAlt_ !== undefined && sAlt_ !== null)
            this.sAlt = sAlt_;
    }
}

export const MESSAGE_OWNER = {
    YOU: 'y',
    THEM: 't'
}
export type MESSAGE_OWNER = typeof MESSAGE_OWNER[keyof typeof MESSAGE_OWNER];

export const MESSAGE_TYPE = {
    NORMAL: 'n',
    REPLIED: 'r',
    TAGGED: 't',
    FORWARDED: 'f'
}
export type MESSAGE_TYPE = typeof MESSAGE_TYPE[keyof typeof MESSAGE_TYPE];

export class MessageContext {
    index: number;
    owner: MESSAGE_OWNER;
    type: MESSAGE_TYPE;
    sDate?: string;
    sDateTime?: string;
    sUser?: string;
    sTagged?: string;
    aMessage?: DataSection[];
    aMessageReply?: DataSection[];
}


export type DOM_PARSER_T = {
    CONVERSATION_NAME: string; // div[aria-label*="Conversation with"] a:not([target])[aria-label][tabindex="0"]
    CONVERSATION_BASE: string; // 'div[aria-label*="Messages in"]'    
    CONVERSATION_BASE_MESSAGE_MATCH: string; // 'div

    // Contains the message Name[0], Unknown[1], Content|Image[2]
    MESSAGE_BASE: string;// 'div[role="row"][style] div:first-child '
    MESSSAGE: {
        DATE_TIME: string;//  'div > div * h3'
        CHAT: {
            NAME: Array<string>;// ['div > div * h4 > span', 'div > div > span']
            CONTENT_BASE: string;// 'div > div[data-scope="messages_table"]'
            CONTENT: {
                TEXT: string;// 'img:not([width])[alt="Open photo"],img:not([width])[alt="Original image"], div[dir="auto"]'
                TEXT_REPLY: string;// 'span[dir="auto"] > div > div'
                EMOJI_SPAM: string;// 'span.html-span > img[height="32"]'
                IMAGE: string;// 'img[alt="Open photo"]'
                AUDIO_VIDEO_CALL: string;// 'div[aria-label$=" call"]'

                VIDEO: string;// 'video';
                AUDIO_SAMPLE: string;// 'div[aria-label="Audio scrubber"]';

                UNSENT: string;// 'div[role="presentation"] > span > div > span[dir="auto"] > div'

                ATTACHMENT: string;// 'a[aria-label^="Open attachment"]'
                ATTACHMENT_EXTERN: string; // 'a[href*="attachment_id="]'

                LINK: string; // 'a[target="_blank"]'
            }
        }
    }
}