
import { MESSAGE_TYPE, MessageContext, STATIC } from "./lib/types";

import { ParseCmdline, OPTIONS_T } from "./lib/arguments";
import { generatorSelect } from "./generator-select";
import { FacebookContext, LoadFacebookHTML, LoadParser, ProcessFacebook } from "./html-processor";
import { MessageHash } from "./message-hash";
import assert from "assert";
import { GENERATOR_CONTEXT } from "./lib/generator/igenerator";
import path from "path";
import { GLOBALS, LogInfo, LogMinimum } from "./lib/global";

var options: OPTIONS_T;

type MergeStack = {
    date: number;
    msgStack: MessageContext[];
}

// TODO: detect timezone
function parseUKDateTime(str) {
    const [datePart, timePart] = str.split(", ");

    if (timePart === undefined)
        return 0;

    const dmy = datePart.split("/");
    if (dmy.length < 3) {
        return Date.parse(dmy);
    }

    const [day, month, year] = dmy.map(Number);
    const hm = timePart.split(":");
    if (hm.length > 1) {
        const [hour, minute] = hm.map(Number);
        // Construct as UK time (Europe/London) 
        return (new Date(Date.UTC(year, month - 1, day, hour, minute))).getTime();
    }

    return (new Date(Date.UTC(year, month - 1, day, 0, 0))).getTime();

}


function MessageStackFirstDate(messageStack: MessageContext[]): number {

    // locate the first date
    let firstDate: number = 0;
    for (let m of messageStack) {
        if (m.sDateTime) {
            let startDate = parseUKDateTime(m.sDateTime);
            if (startDate) {
                firstDate = startDate;
                break;
            }
        }
        if (m.sDate) {
            let startDate = Date.parse(m.sDate);
            if (startDate) {
                firstDate = startDate;
                break;
            }
        }
    }

    return firstDate;

}


function locateMessageByHash(messageStack: MessageContext[], offset: number, hash: string) {
    for (let i = offset, n = messageStack.length; i < n; i++) {
        const msg = messageStack[i];
        if (MessageHash(msg) == hash) {
            return i;
        }

        //if(offset > 0) {
        // if we have an offset, then we have a previous match so that means we failed
        //    break;
        //}
    }
    return -1;
}


/**
* Main
*/
async function main() {

    options = await ParseCmdline();

    GLOBALS.IS_LIVE_RELOAD = options.live;
    GLOBALS.IS_DEBUG = options.debug;
    GLOBALS.LOG_LEVEL = options.log;

    LogMinimum(STATIC.APP + ' ' + STATIC.VERSION, STATIC.DESC)
    

    if (!LoadParser(options))
        return;

    // load first document 
    var sourceContext: FacebookContext | undefined = await LoadFacebookHTML(options, 0);
    if (sourceContext === undefined) {
        console.error(`Failed to load source document: ${options.sources[0]}`)
        return;
    }

    const iGenerator = generatorSelect(options, sourceContext.sConversationName);

    // generate message stack
    const sourceMessageStack = ProcessFacebook(options, sourceContext, 0);
    assert(sourceMessageStack.length);

    const GeneratorContext: GENERATOR_CONTEXT[] = [];
    var resultMessageGeneratorStack: MessageContext[] = [];

    var pathParts = path.parse(options.sources[0]);

    GeneratorContext.push({
        source_dir: pathParts.dir
    })


    // check if we are merging with the source
    if (options.sources.length > 1) {

        // perform message stack injections
        var fullMergeStacks: Array<MergeStack> = [];
        fullMergeStacks.push({
            date: MessageStackFirstDate(sourceMessageStack),
            msgStack: sourceMessageStack
        })
        for (let iMerge = 1; iMerge < options.sources.length; iMerge++) {
            var mergeContext: FacebookContext | undefined = await LoadFacebookHTML(options, iMerge);
            if (mergeContext === undefined) {
                console.error(`Failed to load source merging document: ${options.sources[iMerge]}`)
                return;
            }

            // generate message stack
            const mergeMessageStack = ProcessFacebook(options, mergeContext, GeneratorContext.length);
            assert(mergeMessageStack.length);

            var pathParts = path.parse(options.sources[iMerge]);

            fullMergeStacks.push({
                date: MessageStackFirstDate(mergeMessageStack),
                msgStack: mergeMessageStack
            });

            GeneratorContext.push({
                source_dir: pathParts.dir
            })
        }

        // now order the full list of merge stacks in order by date
        fullMergeStacks.sort((a, b) => {
            if (a.date == b.date)
                return 0;
            return a.date < b.date ? -1 : 1;
        });


        // push first stack onto our results
        resultMessageGeneratorStack.push(...fullMergeStacks[0].msgStack);

        // remove duplicate entries from current message end to the next ones begin
        for (let i = 1, n = fullMergeStacks.length; i < n; i++) {

            const msgStackCurrent = fullMergeStacks[i];
            if (msgStackCurrent.msgStack.length == 0)
                continue;

            const nActiveContext = msgStackCurrent.msgStack[0].context;

            // we scan through result stack to remove duplicate messages from the current stack

            let duplicateBegin = -1;
            let duplicateEnd = -1;
            let stackIndex = 0;
            let currentMatchBegin = -1;
            for (let x = 0, y = msgStackCurrent.msgStack.length; x < y; x++) {
                const msg = msgStackCurrent.msgStack[x];
                let foundIndex = locateMessageByHash(resultMessageGeneratorStack, stackIndex, MessageHash(msg));
                if (foundIndex >= 0) {

                    stackIndex = foundIndex + 1;

                    if (duplicateBegin == -1) {
                        currentMatchBegin = x;
                        duplicateBegin = foundIndex;
                    }

                    duplicateEnd = foundIndex;
                } else {
                    if (duplicateEnd !== -1 && duplicateBegin != duplicateEnd)
                        break;
                    duplicateBegin = -1;
                }
            }

            if (duplicateBegin >= 0) {

                const duplicateCount = (duplicateEnd - duplicateBegin) + 1;

                // does the current stack exist completly in the result stack
                // if so then ignore our current processing one
                if (duplicateEnd != resultMessageGeneratorStack.length - 1) {

                    // check if this current stack matches 100%
                    // if not then it is partial and comes from users writing duplicate content
                    if (duplicateCount != msgStackCurrent.msgStack.length) {
                        continue;
                    }

                    // we are inside, 100% match so just continue
                }

                if (duplicateCount)
                    msgStackCurrent.msgStack.splice(currentMatchBegin, duplicateCount);
            }

            // push first stack onto our results
            if (msgStackCurrent.msgStack.length) {

                // inject a message of type split
                const split = new MessageContext(nActiveContext);
                split.type = MESSAGE_TYPE.MERGED;
                resultMessageGeneratorStack.push(split);

                resultMessageGeneratorStack.push(...msgStackCurrent.msgStack);
            } else {

                LogInfo(`Content already exists, Skipping merge of ${GeneratorContext[nActiveContext].source_dir}`);
                
            }
        }

        // fix indexes
        let index = 0;
        for (let msg of resultMessageGeneratorStack) {
            msg.index = index++;
        }

    } else {

        // push first stack onto our results
        resultMessageGeneratorStack.push(...sourceMessageStack);
    }


    iGenerator.WriteHead({
        conversition_name: sourceContext.sConversationName,
        conversition_name_img: sourceContext.eConversationNameImage,
        conversition_owner_img: sourceContext.eConversationOwnerImage,
        data: sourceContext.jsonCollection
    });

    let prevMsg: MessageContext = new MessageContext(-1);

    var nFrom = Math.max(options._offset);
    var nTo = options._count > 0 ? (nFrom + options._count) : nFrom + resultMessageGeneratorStack.length;
    if (nTo > resultMessageGeneratorStack.length)
        nTo = resultMessageGeneratorStack.length;
     
    LogInfo(`Generating results from index ${nFrom}..${nTo}`);

    for (let i = nFrom; i < nTo; i++) {
        const msg = resultMessageGeneratorStack[i];
        iGenerator.WriteMessage(msg, prevMsg, GeneratorContext[msg.context]);
        prevMsg = msg;
    }

    iGenerator.WriteFoot();

}

main();
