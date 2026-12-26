import { DATA_SECTION_TYPE, MESSAGE_TYPE, MessageContext } from "./lib/types";
import crypto from "crypto";

export function MessageHash(msg: MessageContext): string {
    if (msg.sMsgHash !== undefined)
        return msg.sMsgHash;

    // Warning: Do not hash dates, they may change due to the way facebook shows current messages.

    const hash = crypto.createHash("md5")
    if (!msg.aMessage && !msg.aMessageReply)
        return '';

    hash.update(msg.owner, "utf8");
    hash.update(msg.type, "utf8");

    if (msg.sTagged?.length)
        hash.update(msg.sTagged, "utf8");

    if (msg.aMessage) {
        for (let m of msg.aMessage) {

            if (m.sAlt)
                hash.update(m.sAlt, "utf8");

            if (m.eType == DATA_SECTION_TYPE.EMOJI) {
                // sData link is broken, this is possible theme defined and can change
                continue;
            }

            hash.update(m.sData, "utf8");
        }
    }

    if (msg.aMessageReply) {
        for (let m of msg.aMessageReply) {

            if (m.sAlt)
                hash.update(m.sAlt, "utf8");

            if (m.eType == DATA_SECTION_TYPE.EMOJI) {
                // sData link is broken, this is possible theme defined and can change
                continue;
            }

            hash.update(m.sData, "utf8");
        }
    }

    msg.sMsgHash = hash.digest("hex");
    return msg.sMsgHash;
}