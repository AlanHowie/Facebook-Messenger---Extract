import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import path from "path";
import { EnsureDirectory, FileExists } from "./utils";
import { LOG_LEVEL } from "./global";

export const GENERATORS = {
    HTML: 'html',
    CONSOLE: 'console',
    JSON: 'json'
}
export type GENERATORS = typeof GENERATORS[keyof typeof GENERATORS];

const GENERATOR_CHOICES = Object.values(GENERATORS);

const MEDIA_DIR_NAME = 'media'
/*
-- Previously Required for yargs
interface Arguments {
    [x: string]: unknown;
    li: boolean;
    live: boolean;
    link: boolean,
    overwrite: boolean;
    ov: boolean;
    o: number;
    offset: number;
    c: number;
    count: number;
    v: number;
    verbose: boolean;
    l: number,
    log: number,
    generator: GENERATORS;
}*/

export type OPTIONS_T = {
    log: LOG_LEVEL;
    sources: string[];
    output: string;
    _offset: number;
    _count: number;
    generator: GENERATORS;
    live: boolean;
    link_assets: boolean;
    debug: boolean;
    media_folder: string;
    dest_dir: string;
    overwrite: boolean;
};

function EnvOrDefaultValidate<T>(ENV_NAME: string, def: T, validate: (v: unknown, def: T) => T): T {

    if (process.env[ENV_NAME] !== undefined) {
        var v: string = process.env[ENV_NAME];
        console.log(`Using Default Env: ${ENV_NAME}=${v}`)
        return validate(v, def);
    }

    return def;
}

function EnvOrDefaultStr(ENV_NAME: string, def: string): string {

    if (process.env[ENV_NAME] !== undefined) {
        const v = process.env[ENV_NAME];
        console.log(`Using Default Env: ${ENV_NAME}=${v}`);
        return v;
    }
    return def;
}

function EnvOrDefaultNum(ENV_NAME: string, def: number): number {
    if (process.env[ENV_NAME] !== undefined && process.env[ENV_NAME].length) {
        const v = process.env[ENV_NAME];
        console.log(`Using Default Env: ${ENV_NAME}=${v}`)
        return parseInt(v);
    }

    return def;
}

function EnvOrDefaultBool(ENV_NAME: string, def: boolean): boolean {
    if (process.env[ENV_NAME] !== undefined && process.env[ENV_NAME].length) {
        var v = process.env[ENV_NAME].toLowerCase();
        console.log(`Using Default Env: ${ENV_NAME}=${v}`);
        if (v == 'true')
            return true;
        if (v == 'false')
            return false;

        const n = parseInt(v);
        return n > 0;
    }

    return def;
}

async function yargs_e(error: string) {
    console.error(error)
    console.error(await yargs.getHelp())
    process.exit(1)
}

export async function ParseCmdline(): Promise<OPTIONS_T> {
    const argv = yargs(hideBin(process.argv))
        .usage([
            'Usage: $0 [options] source-file1 [source-file2 source-file3](Merging) ',
            '',
            'source-file[#]: Messenger source HTM(L) file (`Save As...` Document) in a folder containging',
            '                all download webpage assets.'
        ]
            .join('\n'))
        .option('verbose', {
            alias: 'v',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_VERBOSE', false),
            description: 'Display additional information'
        })
        .option('log', {
            alias: 'l',
            type: 'number',
            default: EnvOrDefaultNum('FBME_LOG_LEVEL', LOG_LEVEL.NONE),
            description: 'Level of additional display information to display: 0 (minimum), 1 (basic), 2 (debug)'
        })
        .implies('log', 'verbose')
        .option('overwrite', {
            alias: 'ov',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_OVERWRITE', false),
            description: 'Allow overwrite of images and videos when generating an assets directory (See: link-assets)'
        })
        .option('generator', {
            alias: 'g',
            default: EnvOrDefaultValidate('FBME_GENERATOR', 'console', (v: string) => {
                v = v.toLowerCase()
                if (GENERATOR_CHOICES.includes(v))
                    return v;
                return GENERATORS.CONSOLE;
            }),
            choices: [...GENERATOR_CHOICES, ...GENERATOR_CHOICES.map(a => ':' + a)],
            description: 'Select the output generator, how the results will be displayed'
        })
        .option('offset', {
            alias: 'o',
            type: 'number',
            default: EnvOrDefaultNum('FBME_OFFSET', 0),
            description: 'Dump messages from this index onwards'
        })
        .option('count', {
            alias: 'c',
            type: 'number',
            default: EnvOrDefaultNum('FBME_COUNT', -1),
            description: 'Dump maximum number of messages '
        })
        .option('live', {
            alias: 'li',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_LIVE', false),
            description: 'Run Live Reload (Style Development)'
        })
        .option('link-assets', {
            alias: 'la',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_LINK_ASSETS', false),
            description: 'Allow file based assets to be linked to resulting meta (No Copy)'
        })
        .option('debug', {
            alias: 'd',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_DEBUG', false),
            description: `Debug Development, Don't copy assets, link assets via server and no extra cleaning (Node Development)`
        })
        .option('output', {
            alias: 'out',
            type: 'string',
            default: EnvOrDefaultStr('FBME_OUTPUT', 'extracted.html'),
            description: 'Generated HTML output file'
        })
        .fail(function (msg, err, yargs) {
            if (err) throw err // preserve stack
            console.error(msg)
            console.error('You should be doing', yargs.getHelp())
            process.exit(1)
        })
        .parseSync();

    if (argv._.length == 0) {
        await yargs_e('No input Facebook messenger html given')
    }

    if(argv.generator[0] === ':')
        argv.generator = argv.generator.substring(1);

    if (argv.generator !== 'console') {
        if (!argv.output) {
            await yargs_e(`No output file for ${argv.generator} given (--output)`)
        }
    }

    if (argv.offset < 0)
        argv.offset = 0;

    var def_log_level: LOG_LEVEL = LOG_LEVEL.NONE;
    if (argv.verbose) {
        var n = argv.log as LOG_LEVEL;
        if (n < LOG_LEVEL.BASIC) n = LOG_LEVEL.BASIC;
        if (n > LOG_LEVEL.DEBUG) n = LOG_LEVEL.DEBUG;
        def_log_level = n;
    }

    const sources = argv._.map((a) => a as string)

    const dest_dir = path.parse(argv.output).dir;

    const media_full_dir = path.join(dest_dir, MEDIA_DIR_NAME);

    if (!EnsureDirectory(media_full_dir)) {
        console.error([
            `Failed to create: ${media_full_dir}.`,
            `Error: Directory Unwritable`
        ].join("\n"))
        process.exit(1)
    }

    var res = {
        log: def_log_level,
        sources: sources,
        output: argv.output,
        _offset: argv.offset,
        _count: argv.count,
        live: argv.live as boolean,
        link_assets: argv["link-assets"] as boolean,
        debug: argv.debug as boolean,
        generator: argv.generator as GENERATORS,
        media_folder: MEDIA_DIR_NAME,
        dest_dir: dest_dir,
        overwrite: argv.overwrite
    } satisfies OPTIONS_T;

    // Ensure the source and output files are not the same!
    if (sources.filter((a) => a.toLowerCase() == res.output.toLowerCase()).length) {
        await yargs_e('Source and output are the same file, will overwrite original document')
    }

    for (let source of sources) {
        if (!FileExists(source)) {
            await yargs_e(`Source document dose not exist or is inaccessible: ${source}`)
        }
    }

    //if (argv.overwrite == false && fileExists(res.output)) {
    //    await yargs_e('Output already exists, to overwrite specify the --overwrite or -ov [alias] flag')
    //}

    return res;
}