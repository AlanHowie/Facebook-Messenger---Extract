import path from "path"
import fs, { mkdirSync } from "fs";
import ncp from "ncp";
import assert from "assert";


export const ASSETS_DIR = path.join(__dirname, "..", "..", "..", "assets");

type cb_done = (errors: string | undefined) => void

function isWritable(path) {
    var stats = fs.lstatSync(path, { throwIfNoEntry: false });
    return stats !== undefined;
}

function mkDir(target, done: cb_done) {
    fs.mkdir(target, 0o777, function (err) {
        if (err) {
            return done([
                `Failed to make directory: ${target}`,
                `Error: ${err}`
            ].join("\n"));
        } else {
            done(undefined);
        }
    });
}

function copyDir(destination, done: cb_done) {

    ncp(ASSETS_DIR, destination, function (err) {
        if (err) {
            done([
                `Failed to copy assets to ${destination}.`,
                `Assets Dir: ${ASSETS_DIR}`,
                `Error: ${err}`
            ].join("\n"));
        } else {
            done(undefined);
        }
    });
}

function dirExists(file: string): boolean {
    try {
        //fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
        const stats = fs.statSync(file);
        return stats.isDirectory();
    } catch (err) {
    }

    return false;
}

export function copyAssets(destination: string, done: cb_done) {

    if (dirExists(destination)) {
        if (isWritable(destination)) {
            copyDir(destination, done);
        } else {
            done([
                `Failed to copy assets to ${destination}.`,
                `Error: Directory Unwritable`
            ].join("\n"))
        }
    }
    else {
        return mkDir(destination, (err) => {
            if (err) {
                done(err);
            } else {
                copyDir(destination, done);
            }
        });
    };
}

var dirMapCreated: Set<string> = new Set;

export function ensureDirectory(dir): boolean {

    if (dirMapCreated.has(dir)) {
        return true;
    }

    if (dirExists(dir)) {
        if (isWritable(dir)) {
            dirMapCreated.add(dir);
        } else {
            return false;
        }
    } else {
        try {
            mkdirSync(dir, { mode: 0o777, });
            dirMapCreated.add(dir);
        } catch (e) {
            return false;
        }
    }

    return true;
}




// imgData ion the format 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgA'
export function b64ImageSave(dir: string, baseName: string, imgData: string, log: boolean) {
    var base64DataParts = imgData.split(';base64,');
    assert(base64DataParts.length == 2);
    var dataTag = base64DataParts[0].split(':');
    assert(dataTag.length == 2);
    assert(dataTag[0] == 'data');

    var dataTypes = dataTag[1].split('/');
    assert(dataTypes.length == 2 && dataTypes[0] == 'image');

    var resultFile = baseName + '.' + dataTypes[1];
    var writeFile = path.join(dir, resultFile)
    fs.writeFile(writeFile, base64DataParts[1], { encoding: 'base64' }, function (err) {
        if (err) {
            console.error([
                `Failed to create: ${writeFile}.`,
                `Error: ${err}`
            ].join("\n"))
            process.exit(1)
        }
        if (log)
            console.debug(`Extracted ${resultFile}`);
    });
    return resultFile;
}
