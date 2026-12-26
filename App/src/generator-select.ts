import path from "path";
import { IGenerator } from "./lib/generator/igenerator";
import { OPTIONS_T } from "./lib/arguments";
import { ConsoleGenerator } from "./lib/generator/console-generator";
import { HTMLGenerator } from "./lib/generator/html-generator";
import { JSONGenerator } from "./lib/generator/json-generator";
import { LOG_LEVEL } from "./lib/global";
import { JSON_COLLECTION_DATA } from "./html-processor";

export function generatorSelect(options: OPTIONS_T, sConversationName: string | null) {

    var iGenerator: IGenerator;

    var sourceParsedPath = path.parse(options.sources[0]);
    const sourceDir = path.resolve(sourceParsedPath.dir) + path.sep;
    const genDir = path.resolve(path.parse(options.output).dir) + path.sep;
    //var resolved = path.relative(genDir, sourceDir) + path.sep;

    var sTitle;
    if (sConversationName === null) {
        sConversationName = sourceParsedPath.dir.substring(sourceParsedPath.dir.lastIndexOf('/') + 1)
        sTitle = sConversationName + + '/' + sourceParsedPath.base;
    } else {
        sTitle = 'Conversation with: ' + sConversationName;
    }


    if (options.generator == 'html') {
        if (options.log >= LOG_LEVEL.MIN) {
            console.log(`Generating HTML: ` + options.output)
        }
        iGenerator = new HTMLGenerator({
            filename: options.output,
            media_folder: options.media_folder,
            dest_folder: options.dest_dir,
            overwrite: options.overwrite,
            use_links: options.link_assets,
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
            media_folder: options.media_folder,
            dest_folder: options.dest_dir,
            use_links: options.link_assets,
            overwrite: options.overwrite,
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

    return iGenerator;
}

function on_generator_complete() {
    console.info('End');
}
