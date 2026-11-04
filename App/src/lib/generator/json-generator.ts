import { writeFileSync } from "fs";
import { GENERATOR_CONTEXT, GENERATOR_HEAD, IGenerator } from "./igenerator";
import { DATA_SECTION_TYPE, DataSection, MessageContext, MESSAGE_OWNER, MESSAGE_TYPE, STATIC } from "../types";

import { processImageDataSection, processVideoDataSection } from "../assets";
import { GLOBALS } from "../global";
import { JSON_COLLECTION_DATA_USER } from "../../html-processor";

export class JSON_DataSection {
    t: DATA_SECTION_TYPE | 'unavailable'; // eType
    e?: boolean; // External Link?
    b64?: boolean; // is data base64 encoded
    d: string; // Data
    a?: string; // Alt
    constructor(eType_: DATA_SECTION_TYPE, sData_: string, sAlt_: string | undefined | null = undefined) {
        this.t = eType_;
        this.d = sData_;
        if (sAlt_ !== undefined && sAlt_ !== null)
            this.a = sAlt_;
    }
}

type JSON_MSG = {
    index: number;
    owner: MESSAGE_OWNER;
    type: MESSAGE_TYPE;
    d?: string; // date
    dt?: string; // date time
    u?: string; // used
    t?: string; // tagged
    m?: JSON_DataSection[]; // message
    mr?: JSON_DataSection[]; // message reply
};

type JSON_ROOT = {
    title: string;
    
    user?:JSON_COLLECTION_DATA_USER;

    about: typeof STATIC,

    conversation: {
        name: string;
        name_img?: string;
        owner_img?: string;
    }

    messages: JSON_MSG[];
}


export class JSONGenerator implements IGenerator {

    private _outfile: string;
    private _root: JSON_ROOT;
    private _current_date: string;
    private _dest_folder: string;
    private _media_folder: string;
    private _use_links: boolean;
    private _overwrite: boolean;
    

    private _on_complete: () => void;

    constructor(options: {
        filename: string,
        dest_folder: string,
        media_folder: string,
        use_links: boolean,
        overwrite: boolean,
        title: string,
        conversation_name: string,        
        on_complete: () => void
    }) { //(sFileName: string, sBasePath: string, verbose: boolean) {

        this._current_date = '';
        this._outfile = options.filename;
        this._dest_folder = options.dest_folder;
        this._media_folder = options.media_folder;
        this._use_links = options.use_links;
        this._overwrite = options.overwrite;

        this._root = {
            title: options.title,
            about: STATIC,
            conversation: {
                name: options.conversation_name,           
            },
            messages: []
        }

        this._on_complete = options.on_complete;
    }
    
    WriteHead(head:GENERATOR_HEAD) {

        this._root.user = head.data.user

        if(head.conversition_name_img)
            this._root .conversation.name_img = head.conversition_name_img

        if(head.conversition_owner_img)
            this._root .conversation.owner_img = head.conversition_owner_img
    }


    private toJsonMsg(dataSection: DataSection, msg_index: number, sub_index: number, context: GENERATOR_CONTEXT): JSON_DataSection {

        const ds: JSON_DataSection = {
            d: dataSection.sData,
            t: dataSection.eType,
            a: dataSection.sAlt
        }

        /**
         * Emioji
         */
        if (dataSection.eType == DATA_SECTION_TYPE.EMOJI) {
            const imageLocation = processImageDataSection({
                dataSection: dataSection,
                source_dir: context.source_dir,
                media_folder: this._media_folder,
                dest_dir: this._dest_folder,
                group_id: msg_index,
                sub_index: sub_index,
                use_links: this._use_links,
                overwrite: this._overwrite
            });
            
            ds.d = imageLocation.path;
            if (imageLocation.is_base64)
                ds.b64 = true;
        }
        /**
         * Image
         */
        else if (dataSection.eType == DATA_SECTION_TYPE.IMAGE) {

            const imageLocation = processImageDataSection({
                dataSection: dataSection,
                source_dir: context.source_dir,
                media_folder: this._media_folder,
                dest_dir: this._dest_folder,
                group_id: msg_index,
                sub_index: sub_index,
                use_links: this._use_links,
                overwrite: this._overwrite
            });



            if (imageLocation.path.length == 0) {
                ds.t = 'unavailable';
                ds.d = '';
            } else {
                ds.d = imageLocation.path;
            }

            if (imageLocation.is_base64)
                ds.b64 = true;
        }

        /**
         * Audio Sample
         */
        else if (dataSection.eType == DATA_SECTION_TYPE.AUDIO_SAMPLE) {

        }

        /**
         * Audio Call
         */
        else if (dataSection.eType == DATA_SECTION_TYPE.AUDIO_CALL) {

        }

        /**
         * Video Call
         */
        else if (dataSection.eType == DATA_SECTION_TYPE.VIDEO_CALL) {

        }

        /**
        * Video 
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.VIDEO) {

            const videoLocation = processVideoDataSection({
                dataSection: dataSection,
                source_dir: context.source_dir,
                media_folder: this._media_folder,
                dest_dir: this._dest_folder,
                use_links: this._use_links,
                overwrite: this._overwrite
            });

            if (videoLocation.unavailable) {
                // TODO: Whats in the blob
                ds.d = '';// unavailable
            } else {
                ds.d = videoLocation.path;
            }

            if (videoLocation.external)
                ds.e = true;
        }

        /**
        * Security Upgrade
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.SECURITY_UPGRADE) {

        }

        /**
        * Attachment
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.ATTACHMENT) {

        }

        /**
        * New Line
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.NEW_LINE) {

        }

        /**
        * Link
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.LINK) {

        }

        /**
        * Empty
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.EMPTY) {

        }

        /**
        * SVG
        */
        else if (dataSection.eType == DATA_SECTION_TYPE.SVG) {

        }
        return ds;
    }


    WriteMessage(message: MessageContext, messagePrev: MessageContext, context: GENERATOR_CONTEXT) {

        // check if the date has changed
        if (message.sDate && message.sDate !== this._current_date) {
            this._current_date = message.sDate;
        } else {
            message.sDate = undefined;
        }

        const json_msg: JSON_MSG = {
            index: message.index,
            owner: message.owner,
            type: message.type,
            d: message.sDate,
            dt: message.sDateTime,
            u: message.sUser,
            t: message.sTagged,
        }

        this._root.messages.push(json_msg);

        if (message.aMessage && message.aMessage.length) {
            json_msg.m = [];
            let i = 0;
            for (const m of message.aMessage) {
                json_msg.m.push(this.toJsonMsg(m, message.index, i++, context));
            }
        }
        if (message.aMessageReply && message.aMessageReply.length) {
            json_msg.mr = [];
            let i = 0;
            for (const mr of message.aMessageReply) {
                json_msg.mr.push(this.toJsonMsg(mr, message.index, i++, context));
            }
        }
    }

    WriteFoot() {
        let contents;
        if (GLOBALS.IS_DEBUG)
            contents = JSON.stringify(this._root, null, 4);
        else
            contents = JSON.stringify(this._root);

        try {
            writeFileSync(this._outfile, contents, 'utf8')
            return true;
        } catch (e) {
            return false;
        }
    }

}