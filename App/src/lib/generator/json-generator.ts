import { copyFileSync, createWriteStream, readFileSync, writeFileSync, WriteStream } from "fs";
import { IGenerator } from "./igenerator";
import { DATA_SECTION_TYPE, DataSection, GLOBALS, MessageContext, STATIC, MESSAGE_OWNER, MESSAGE_TYPE, LOG_LEVEL } from "../types";

import path from "path";
import assert from "assert";
import { b64ImageSave, ensureDirectory } from "../assets";

const EXTRACTED_DIR_NAME = 'meta-images';

export class JSON_DataSection {
    t: DATA_SECTION_TYPE | 'unavailable'; // eType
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
    conversation_name: string;

    messages: JSON_MSG[];
}


export class JSONGenerator implements IGenerator {

    private _log: LOG_LEVEL;
    private _outfile: string;
    private _root: JSON_ROOT;
    private _current_date: string;
    private _images_full_dir: string;
    private _base_path: string;


    private _on_complete: () => void;

    constructor(options: {
        log: LOG_LEVEL,
        filename: string,
        sourcepath: string,
        title: string,
        conversation_name: string,
        on_complete: () => void
    }) { //(sFileName: string, sBasePath: string, verbose: boolean) {

        this._log = options.log;
        this._current_date = '';
        this._outfile = options.filename;
        this._base_path = options.sourcepath;
        this._images_full_dir = path.join(path.parse(options.filename).dir, EXTRACTED_DIR_NAME);

        if (!ensureDirectory(this._images_full_dir)) {
            console.error([
                `Failed to create: ${this._images_full_dir}.`,
                `Error: Directory Unwritable`
            ].join("\n"))
            process.exit(1)
        }

        this._root = {
            title: options.title,
            conversation_name: options.conversation_name,
            messages: []
        }

        this._on_complete = options.on_complete;
    }
    WriteHead() {

    }


    private toJsonMsg(dataSection: DataSection, msg_index: number, sub_index: number): JSON_DataSection {

        const ds: JSON_DataSection = {
            d: dataSection.sData,
            t: dataSection.eType,
            a: dataSection.sAlt
        }

        /**
         * Emioji
         */
        if (dataSection.eType == DATA_SECTION_TYPE.EMOJI) {
            ds.d = (dataSection.sData).replace('\\', '/');;
        }
        /**
         * Image
         */
        else if (dataSection.eType == DATA_SECTION_TYPE.IMAGE) {
            // check if image is encoded as base64 raw image
            if (dataSection.sData[0] == 'd' && dataSection.sData.startsWith('data:')) {
                //aMarkup.push(`<div class="pic" ><img class='base64' src="${data.sData}" /></div>`);

                // generate a unique name and export this to a file
                var imageName = `b64_${msg_index}_${sub_index}`;

                ds.d = b64ImageSave(this._images_full_dir, imageName, dataSection.sData, this._log >= LOG_LEVEL.DEBUG);


            } else {
                //aMarkup.push(`<div class="pic" ><img src="${this.sBasePath}${data.sData}" /></div>`);

                if (dataSection.sData[0] == 'b' && dataSection.sData.startsWith('blob:')) {
                    // TODO: Whats in the blob
                    ds.t = 'unavailable';
                    ds.d = '';
                } else {
                    // copy the image to _images_full_dir
                    const decodedFileName = decodeURI(dataSection.sData);
                    const fileParts = path.parse(decodedFileName);
                    const sourceImageFile = path.resolve(path.join('./', this._base_path, decodedFileName));
                    const destImageFile = path.resolve(path.join(this._images_full_dir, fileParts.base));
                    copyFileSync(sourceImageFile, destImageFile);
                    ds.d = fileParts.base;
                }
            }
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
            if (dataSection.sData.length == 0 || dataSection.sData.startsWith('blob:')) {
                // TODO: Whats in the blob
                dataSection.sData = '';// unavailable
            }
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


    WriteMessage(message: MessageContext, messagePrev: MessageContext) {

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
                json_msg.m.push(this.toJsonMsg(m, message.index, i++));
            }
        }
        if (message.aMessageReply && message.aMessageReply.length) {
            json_msg.mr = [];
            let i = 0;
            for (const mr of message.aMessageReply) {
                json_msg.mr.push(this.toJsonMsg(mr, message.index, i++));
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