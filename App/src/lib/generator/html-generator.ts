import { createWriteStream, readFileSync, WriteStream } from "fs";
import { IGenerator } from "./igenerator";
import { DATA_SECTION_TYPE, DataSection, GLOBALS, MessageContext, STATIC, MESSAGE_OWNER, MESSAGE_TYPE, LOG_LEVEL } from "../types";
import handlebars from 'handlebars';
import * as dateString from '../view-helpers/date-strings';
import * as uc from '../view-helpers/uts';
import * as ifCond from '../view-helpers/ifCond';
import path from "path";
import { b64ImageSave, copyAssets, ensureDirectory } from "../assets";
import assert from "assert";

var minify = require('html-minifier').minify;

const ASSETS_DIR_NAME = 'fbmassets';
const EXTRACTED_DIR_NAME = 'extracted-images';
const END_OF_LINE = "\r\n"

const re_encode_search = /[&<>'"]/g;
const encode_search_replace_with = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;'
}


function encode(str: string) {
    return str.replace(re_encode_search,
        tag => (encode_search_replace_with[tag]));
}


type markup_result_t = {
    //tagImage: boolean;
    //tagAudio: boolean;
    //tagVideo: boolean;
    //tagSecurity: boolean;
    //tagAttachment: boolean;
    content: string;
}

function configureHandlebars(): typeof handlebars {
    const instance = handlebars.create();

    dateString.registerHelper(instance);
    uc.registerHelper(instance);
    ifCond.registerHelper(instance);

    return instance;
}

function compileTemplate(name) {
    const content = readFileSync(`./template/${name}.handlebars`, 'utf8');
    // Implement cache if you want
    return hbs.compile(content);
}

function registerPartial(name) {
    const content = readFileSync(`./template/partials/${name}-partial.handlebars`, 'utf8');
    // Implement cache if you want
    hbs.registerPartial(name, content);
}
var hbs = configureHandlebars();

//registerPartial('header');
//registerPartial('footer');

const TPL_HEADER = compileTemplate('header');
const TPL_FOOTER = compileTemplate('footer');
const TPL_MESSAGE = compileTemplate('message');

type TplTags = {
    tag_image?: boolean;
    tag_audio?: boolean;
    tag_audio_call?: boolean;
    tag_video?: boolean;
    tag_video_call?: boolean;
    tag_security?: boolean;
    tag_attachment?: boolean;
    tag_attachment_extern?: boolean;
    tag_link?: boolean;
}

type TplMessage = TplTags & {
    date?: string;
    date_time?: string;
    name?: string;
    content?: string;
    content_reply?: string;
}


export class HTMLGenerator implements IGenerator {

    private _log: LOG_LEVEL;
    private _stream: WriteStream;
    private _base_path: string;
    private _title: string;
    private _conversation_name: string;
    private _current_date: string;
    private _id: number;
    private _assets_dir: string;
    private _asset_full_dir: string;
    private _images_full_dir: string;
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
        this._asset_full_dir = path.join(path.parse(options.filename).dir, ASSETS_DIR_NAME);
        this._images_full_dir = path.join(path.parse(options.filename).dir, EXTRACTED_DIR_NAME);
        this._stream = createWriteStream(options.filename, { flags: 'w' });
        this._base_path = options.sourcepath;
        this._title = options.title;
        this._conversation_name = options.conversation_name;
        this._on_complete = options.on_complete;
        this._id = 0;

        if (GLOBALS.IS_LIVE_RELOAD || GLOBALS.IS_DEBUG)
            this._assets_dir = '/assets';
        else
            this._assets_dir = ASSETS_DIR_NAME;
    }
    WriteHead() {
        this._stream.write(TPL_HEADER({
            assets_dir: this._assets_dir,
            title: this._title,
            conversation_name: this._conversation_name,
            is_live_reload: GLOBALS.IS_LIVE_RELOAD
        }))

    }
    WriteMessage(message: MessageContext, messagePrev: MessageContext) {
        var data: TplMessage = {};

        var markup: markup_result_t | undefined;
        var markup_reply: markup_result_t | undefined;


        // check if the date has changed
        if (message.sDate && message.sDate !== this._current_date) {
            this._current_date = message.sDate;
            this._stream.write(`<div class='msg date-change'>${message.sDate}</div>${END_OF_LINE}`);
        }


        if (message.sDate) {
            data.date = message.sDate;
        }

        if (message.sDateTime) {
            data.date_time = message.sDateTime;
        }

        if (message.sUser) {
            data.name = message.sUser;
        }

        if (message.aMessage) {
            markup = this.generateMessageMarkup(data, message.aMessage, message.index);
            if (markup.content.length == 0) {
                if (this._log >= LOG_LEVEL.DEBUG) {
                    console.debug(`Post has no content: ${message.index}`);
                }
            }
            if (message.aMessageReply)
                markup_reply = this.generateMessageMarkup(data, message.aMessageReply, message.index);
        }



        if (markup) {
            data.content = markup.content;
        }
        if (markup_reply) {
            data.content_reply = markup_reply.content;
        }

        var tags = new Array<string>;
        if (message.owner == MESSAGE_OWNER.YOU) tags.push('you');

        if (message.type == MESSAGE_TYPE.REPLIED) tags.push('replied');
        else if (message.type == MESSAGE_TYPE.FORWARDED) tags.push('forwarded');
        else if (message.type == MESSAGE_TYPE.TAGGED) tags.push('tagged');

        if (data.tag_image) tags.push('img');
        if (data.tag_audio) tags.push('audio');
        if (data.tag_audio_call) tags.push('audio_call');
        if (data.tag_video) tags.push('video');
        if (data.tag_video_call) tags.push('video_call');
        if (data.tag_security) tags.push('security');
        if (data.tag_attachment) tags.push('attachment');
        if (data.tag_attachment_extern) tags.push('attachment-extern');
        if (data.tag_link) tags.push('link');

        var name_prefix: string | undefined = undefined;
        var name_postfix: string | undefined = undefined;

        if (message.type == MESSAGE_TYPE.NORMAL) {
            if (message.sTagged)
                name_postfix = message.sTagged;
        }
        else if (message.type == MESSAGE_TYPE.FORWARDED) {
            name_postfix = 'Forwared';
        }
        else if (message.type == MESSAGE_TYPE.REPLIED) {
            if (!message.sTagged && message.owner == MESSAGE_OWNER.THEM)
                if (message.sUser && message.sUser !== 'You')
                    name_postfix = 'Replied to themselves';
                else {
                    name_postfix = 'Replied to you';
                }
            else {
                name_postfix = 'Replied';
                if (message.sTagged)
                    name_postfix += ' to ' + message.sTagged;
            }
        }
        else if (message.type == MESSAGE_TYPE.TAGGED) {
            if (message.owner == MESSAGE_OWNER.THEM) {
                if (message.sUser && message.sUser !== 'You')
                    name_postfix = 'Tagged themselves';
                else
                    name_postfix = 'Tagged you';
            }
            else {
                name_postfix = 'Tagged';
                if (message.sTagged)
                    name_postfix += ' ' + message.sTagged;
            }
        }

        var message_html = TPL_MESSAGE({
            index: message.index,
            msg: data,
            name_prefix: name_prefix,
            name_postfix: name_postfix,
            tags: tags.length ? tags.join(' ') : false,
            your_msg: message.owner == MESSAGE_OWNER.YOU,
            //you_replied: message.owner == MESSAGE_OWNER.YOU && message.type == MESSAGE_TYPE.REPLIED,
            //they_replied: message.owner == MESSAGE_OWNER.THEM && message.type == MESSAGE_TYPE.REPLIED,
            is_debug: GLOBALS.IS_DEBUG
        })

        if (GLOBALS.IS_DEBUG) {
            this._stream.write(message_html);
        }
        else {
            try {
                var result = minify(message_html, {
                    removeAttributeQuotes: true,
                    collapseWhitespace: true,
                });

                this._stream.write(result);
                this._stream.write(END_OF_LINE);
            } catch (e) {
                console.error(e);
                this._stream.write(message_html);
            }
        }

        this._id++;
    }

    WriteFoot() {

        var self = this;
        const footer = TPL_FOOTER({
            is_deploy: GLOBALS.IS_DEBUG,
            assets_dir: this._assets_dir,
            app_name: STATIC.APP,
            app_version: STATIC.VERSION,
            app_author: STATIC.AUTHOR,
            generated_date: STATIC.DATE,
            is_live_reload: GLOBALS.IS_LIVE_RELOAD
        })
        this._stream.write(footer);
        this._stream.close();

        if (this._log >= LOG_LEVEL.BASIC) {
            console.info('Copying Assets to: ' + this._asset_full_dir);
        }

        copyAssets(this._asset_full_dir, (errors: string | undefined) => {
            if (errors)
                console.error(errors)
            else if (this._log >= LOG_LEVEL.BASIC) {
                console.info('Copying Assets Complete');
            }
            if (self._on_complete)
                self._on_complete();
        });
    }



    private generateMessageMarkup(message: TplMessage, dataSectinos: Array<DataSection>, index: number): markup_result_t {

        var aMarkup: Array<string> = [];
        var result: markup_result_t = {
            content: ''
        }

        dataSectinos.forEach((data, dataIndex) => {
            if (data.eType == DATA_SECTION_TYPE.STRING) {
                aMarkup.push(`<span>${encode(data.sData)}</span>`);
            }
            else if (data.eType == DATA_SECTION_TYPE.EMOJI) {
                var imageFile = './' + (this._base_path + data.sData).replace('\\', '/');
                aMarkup.push(`<img class="emoji" src="${imageFile}" />`);
            }
            else if (data.eType == DATA_SECTION_TYPE.IMAGE) {

                // check if image is encoded as base64 raw image
                if (data.sData[0] == 'd' && data.sData.startsWith('data:')) {
                    //aMarkup.push(`<div class="pic" ><img class='base64' src="${data.sData}" /></div>`);

                    // generate a unique name and export this to a file
                    var imageName = `b64_${index}_${dataIndex}`;
                    if (!ensureDirectory(this._images_full_dir)) {
                        console.error([
                            `Failed to create: ${this._images_full_dir}.`,
                            `Error: Directory Unwritable`
                        ].join("\n"))
                        process.exit(1)
                    }

                    if (GLOBALS.IS_DEBUG) {
                        aMarkup.push(`<a class="pic base64" href="#"><img class='base64' src="${data.sData}" /></a>`);
                    } else {
                        var imageFile = EXTRACTED_DIR_NAME + '/' + b64ImageSave(this._images_full_dir, imageName, data.sData, this._log >= LOG_LEVEL.DEBUG);
                        aMarkup.push(`<a class="pic" href="#"><img src="${imageFile}" /></a>`);
                    }

                    message.tag_image = true;

                } else {
                    //aMarkup.push(`<div class="pic" ><img src="${this.sBasePath}${data.sData}" /></div>`);

                    if (data.sData[0] == 'b' && data.sData.startsWith('blob:')) {
                        aMarkup.push(`<div class="error-img">Image Unavialable<p>Source: ${data.sData.substring(5)}</p></div>`);
                    } else {
                        message.tag_image = true;

                        var imageFile = './' + (this._base_path + data.sData).replace('\\', '/');
                        aMarkup.push(`<a class="pic" href="#"><img src="${imageFile}" /></a>`);
                    }
                }
            }
            else if (data.eType == DATA_SECTION_TYPE.AUDIO_SAMPLE) {
                message.tag_audio = true;
                if (data.sData.length) {
                    aMarkup.push(`<div class="audio-sample">Audio Recording: ${data.sData}</div>`);
                } else {
                    aMarkup.push(`<div class="audio-sample">Audio Recording</div>`);
                }
            } else if (data.eType == DATA_SECTION_TYPE.AUDIO_CALL) {
                message.tag_audio_call = true;
                aMarkup.push(`<div class="audio-call">${data.sData}</div>`);

            } else if (data.eType == DATA_SECTION_TYPE.VIDEO_CALL) {
                message.tag_video_call = true;
                aMarkup.push(`<div class="video-call">${data.sData}</div>`);
            }
            else if (data.eType == DATA_SECTION_TYPE.VIDEO) {
                
                if (data.sData.length && !data.sData.startsWith('blob:')) {
                    var extDot = data.sData.lastIndexOf('.');
                    if (extDot < 0) {
                        aMarkup.push(`<div class="video">Video Unavailable</div>`);
                    } else {
                        var type = data.sData.substring(extDot + 1).toLowerCase();
                        //aMarkup.push(`<div class="video"><video controls playsinline src="${data.sData}" /></div>`);
                        aMarkup.push(`<div class="video"><video controls><source type="video/${type}" src="${data.sData}" />Your browser does not support HTML video.</video></div>`);
                        message.tag_video = true;
                    }
                } else {
                    aMarkup.push(`<div class="video">Video Unavailable</div>`);
                }
                /*          
                Unsuported!!!      
            var extDot = data.sData.lastIndexOf('.');
            if (extDot < 0)
                aMarkup.push(`<div class="video"><h4>ERROR! INVALID VIDEO SOURCE</h4></div>`);
            else {
                var type = data.sData.substring(extDot + 1).toLowerCase();
                aMarkup.push(`<video controls><source type="video/${type}" src="${this._base_path}${data.sData}" />Your browser does not support HTML video.</video>`);
            }
                                    */
            } else if (data.eType == DATA_SECTION_TYPE.SECURITY_UPGRADE) {
                message.tag_security = true;
                aMarkup.push(`${data.sData}`);
            }
            else if (data.eType == DATA_SECTION_TYPE.ATTACHMENT) {
                message.tag_attachment = true;
            }
            else if (data.eType == DATA_SECTION_TYPE.ATTACHMENT_EXTERN) {
                message.tag_attachment_extern = true;
            }
            else if (data.eType == DATA_SECTION_TYPE.NEW_LINE) {
                aMarkup.push(`<div class="new-line"></div>`);
            }
            else if (data.eType == DATA_SECTION_TYPE.LINK) {
                message.tag_link = true;
                aMarkup.push(`<a href='${data.sData}' rel="noreferrer noopener nofollow" target="_blank">${encode(data.sAlt ? data.sAlt : data.sData)}</a>`);
            }
            else if (data.eType == DATA_SECTION_TYPE.EMPTY) {
                aMarkup.push(`<div class="empty-msg"></div>`);
            }
            else if (data.eType == DATA_SECTION_TYPE.SVG) {
                aMarkup.push(`<div class="svg">${data.sData}</div>`);
            } else {

                assert(0);
            }
        })

        result.content = aMarkup.join(' ');
        return result;
    }

}