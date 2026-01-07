import { IGenerator } from "./igenerator";
import { DATA_SECTION_TYPE, MessageContext } from "../types";
import assert from "assert";


const nLineLength = 32;

// Generators
function generateMessageConsole(context: MessageContext) {
    if (!context.aMessage) {
        return;
    }

    var result: Array<string> = [];

    const messages = context.aMessage;
    for (let i = 0; i < messages.length; i++) {
        const message = messages[i];

        switch (message.eType) {
            case DATA_SECTION_TYPE.STRING:
                result.push(message.sData);
                break;
            case DATA_SECTION_TYPE.EMOJI:
                if (message.sAlt)
                    result.push(message.sAlt);
                else
                    result.push('(' + message.sData + ')');
                break;
            case DATA_SECTION_TYPE.IMAGE:
                result.push('IMAGE: ' + message.sData);
                break;
            case DATA_SECTION_TYPE.AUDIO_CALL:
                result.push('AUDIO CALL: ' + message.sData);
                break;
            case DATA_SECTION_TYPE.VIDEO_CALL:
                result.push('VIDEO CALL: ' + message.sData);
                break;
            case DATA_SECTION_TYPE.AUDIO_SAMPLE:
                result.push('AUDIO SAMPLE: ' + message.sData);
                break;
            case DATA_SECTION_TYPE.SECURITY_UPGRADE:
                result.push('Security Upgrade');
                break;
            default:
                assert(0);
        }

    }

    return result.join(' ');
}

export class ConsoleGenerator implements IGenerator {

    private _on_complete: () => void;

    constructor(on_complete) {
        this._on_complete = on_complete;
    }

    WriteHead() {

    }

    WriteMessage(message: MessageContext, messagePrev: MessageContext) {
        // Log Data
        if (message.sDate) {
            console.log('-='.repeat(nLineLength));
            console.log('-= ' + message.sDate + '  '.repeat(nLineLength * 2 - message.sDate.length - 5) + '-=');
            console.log('-='.repeat(nLineLength));
        } else {

        }

        if (message.sDateTime) {
            if (message.sDate === undefined)
                console.log('-='.repeat(nLineLength));
            console.log('Time: ' + message.sDateTime);
        }

        if (message.sUser && messagePrev.sUser !== message.sUser)
            console.log('Name: ' + message.sUser);

        if (message.aMessage)
            console.log(generateMessageConsole(message))
        else {
            //console.error(`Chat message has text content`)
        }

    }
    WriteFoot() {
        if (this._on_complete)
            this._on_complete();
    }
}