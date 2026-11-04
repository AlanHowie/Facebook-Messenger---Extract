import { lstatSync, mkdir, mkdirSync, statSync } from "fs";
import { CB_ON_DONE } from "./types";

export function FileExists(file: string): boolean {
    try {
        //fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
        const stats = statSync(file);
        return stats.isFile();
    } catch (err) {
    }

    return false;
}


export function IsPathWritable(path) {
    var stats = lstatSync(path, { throwIfNoEntry: false });
    return stats !== undefined;
}

export function MakeDir(target, done: CB_ON_DONE) {
    mkdir(target, 0o777, function (err) {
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


export function DirExists(file: string): boolean {
    try {
        //fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
        const stats = statSync(file);
        return stats.isDirectory();
    } catch (err) {
    }

    return false;
}


var dirMapCreated: Set<string> = new Set;
export function EnsureDirectory(dir): boolean {

    if (dirMapCreated.has(dir)) {
        return true;
    }

    if (DirExists(dir)) {
        if (IsPathWritable(dir)) {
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