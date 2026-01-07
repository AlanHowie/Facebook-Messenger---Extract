import yargs from "yargs";
import fs from 'fs';
import { hideBin } from "yargs/helpers"
import { LOG_LEVEL } from "./types";

const GENERATOR_CHOICES = ["html", "console", "json"]
export type GENERATORS = "html" | "console" | "json"; // typeof GENERATOR_CHOICES[number]; /** Currently not supported in linter */

interface Arguments {
    [x: string]: unknown;
    li: boolean;
    live: boolean;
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
}

export type OPTIONS_T = {
    log: LOG_LEVEL;
    source: string;
    output: string;
    offset: number;
    count: number;
    generator: GENERATORS;
    live: boolean;
    debug: boolean;
};

function EnvOrDefault<T>(ENV_NAME: string, def: T, validate: (v: unknown) => T): T {

    if (process.env[ENV_NAME] !== undefined) {
        var v: string = process.env[ENV_NAME];
        return validate(v);
    }

    return def;
}


function EnvOrDefaultNum(ENV_NAME: string, def: number): number {
    if (process.env[ENV_NAME] !== undefined && process.env[ENV_NAME].length) {
        return parseInt(process.env[ENV_NAME]);
    }

    return def;
}

function EnvOrDefaultBool(ENV_NAME: string, def: boolean): boolean {
    if (process.env[ENV_NAME] !== undefined && process.env[ENV_NAME].length) {
        var v = process.env[ENV_NAME].toLowerCase();
        if (v == 'true')
            return true;
        if (v == 'false')
            return false;

        const n = parseInt(v);
        return n > 0;
    }

    return def;
}

function fileExists(file: string): boolean {
    try {
        //fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
        const stats = fs.statSync(file);
        return stats.isFile();
    } catch (err) {
    }

    return false;
}

async function yargs_e(error: string) {
    console.error(error)
    console.error(await yargs.getHelp())
    process.exit(1)
}

export async function parseCmdline(): Promise<OPTIONS_T> {
    const argv = yargs(hideBin(process.argv)) /*yargs(hideBin(process.argv))*/
        .usage([
            'Usage: $0 [options] source-file output-file',
            '',
            'Required:',
            ' source-file: Messenger source htm file (`Save As...` Document)',
            ' output-file: Generated document file (optional if generator is console)'
        ].join('\n'))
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
            description: 'Overwrite the output file if it already exists'
        })
        .option('generator', {
            alias: 'g',
            default: EnvOrDefault('FBME_GENERATOR', 'console', (v: string) => {
                v = v.toLowerCase()
                if (GENERATOR_CHOICES.includes(v))
                    return v;
                return v;
            }),
            choices: GENERATOR_CHOICES,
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
        }).option('live', {
            alias: 'li',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_LIVE', false),
            description: 'Run Live Reload (Style Development)'
        }).option('debug', {
            alias: 'd',
            type: 'boolean',
            default: EnvOrDefaultBool('FBME_DEBUG', false),
            description: `Debug Development, Don't copy assets, link assets via server and no extra cleaning (Node Development)`
        }).fail(function (msg, err, yargs) {
            if (err) throw err // preserve stack
            console.error(msg)
            console.error('You should be doing', yargs.getHelp())
            process.exit(1)
        })
        .parseSync();

    if (argv._.length == 0) {
        await yargs_e('No input Facebook messenger html given')
    }

    if (argv.generator !== 'console') {
        if (argv._.length <= 1) {
            await yargs_e('No export file for ${argv.generator} given')
        }
    }

    if (argv.offset < 0)
        argv.offset = 0;

    var def_log_level:LOG_LEVEL = LOG_LEVEL.NONE;
    if (argv.verbose) {
        var n = argv.log as LOG_LEVEL;
        if (n < LOG_LEVEL.BASIC) n = LOG_LEVEL.BASIC;
        if (n > LOG_LEVEL.DEBUG) n = LOG_LEVEL.DEBUG;
        def_log_level = n;
    }

    var res = {
        log: def_log_level,
        source: argv._[0] as string,
        output: argv._.length > 1 ? argv._[1] as string : '$stdout',
        offset: argv.offset,
        count: argv.count,
        live: argv.live as boolean,
        debug: argv.debug as boolean,
        generator: argv.generator as GENERATORS
    } satisfies OPTIONS_T;

    // Ensure the source and output files are not the same!
    if (res.source == res.output) {
        await yargs_e('Source and output are the same file, will overwrite original document')
    }

    if (!fileExists(res.source)) {
        await yargs_e('Source document dose not exist or is inaccessible')
    }

    if (argv.overwrite == false && fileExists(res.output)) {
        await yargs_e('Output already exists, to overwrite specify the --overwrite or -ov [alias] flag')
    }

    return res;
}