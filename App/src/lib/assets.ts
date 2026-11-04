import path from "path"
import fs, { copyFileSync } from "fs";
import ncp from "ncp";
import assert from "assert";
import { CB_ON_DONE, DATA_SECTION_TYPE, DataSection } from "./types";
import { DirExists, EnsureDirectory, FileExists, IsPathWritable, MakeDir } from "./utils";
import { GLOBALS, LogInfo } from "./global";


export const ASSETS_DIR = path.join(__dirname, "..", "..", "..", "assets");

// Utility copy function to prevent duplicate of the same files, this happens mostly when using emojis
const copyFileCache: Set<string> = new Set;
function CopyFile(source: string, dest: string) {

    try {

        if (copyFileCache.has(dest))
            return true;

        LogInfo(`Copy  ${source} > ${dest}`);

        copyFileSync(source, dest);
        copyFileCache.add(dest);
    } catch (e) {
        console.error(`Error Failed to Copy  ${source} > ${dest}`);
        return false;
    }

    return true;
}

function copyDir(destination, done: CB_ON_DONE) {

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
export function copyAssets(destination: string, done: CB_ON_DONE) {

    if (DirExists(destination)) {
        if (IsPathWritable(destination)) {
            copyDir(destination, done);
        } else {
            done([
                `Failed to copy assets to ${destination}.`,
                `Error: Directory Unwritable`
            ].join("\n"))
        }
    }
    else {
        return MakeDir(destination, (err) => {
            if (err) {
                done(err);
            } else {
                copyDir(destination, done);
            }
        });
    };
}

// imgData ion the format 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgA'
export function b64ImageSave(dir: string, baseName: string, imgData: string) {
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

        LogInfo(`Extracted ${resultFile}`);
    });
    return resultFile;
}


// Returns new path to image
export type MEDIA_IMAGE_RESULT = {
    path: string;
    is_base64: boolean;
}

export function processImageDataSection(ops: {
    dataSection: DataSection,
    source_dir: string,
    dest_dir: string,
    media_folder: string,
    group_id: number,
    sub_index: number,
    use_links: boolean,
    overwrite: boolean
}): MEDIA_IMAGE_RESULT {

    const {
        dataSection,
        source_dir,
        dest_dir,
        media_folder,
        group_id,
        sub_index,
        use_links
    } = ops;

    const destMediaLocation = path.join(dest_dir, media_folder);

    // check if image is encoded as base64 raw image
    if (dataSection.sData[0] == 'd' && dataSection.sData.startsWith('data:')) {
        //aMarkup.push(`<div class="pic" ><img class='base64' src="${data.sData}" /></div>`);

        if (GLOBALS.IS_DEBUG) {
            return {
                path: dataSection.sData,
                is_base64: true
            }
        }

        // generate a unique name and export this to a file
        var imageName = `b64_${group_id}_${sub_index}`;

        return {
            path: b64ImageSave(destMediaLocation, imageName, dataSection.sData),
            is_base64: false
        }

    } else {
        //aMarkup.push(`<div class="pic" ><img src="${this.sBasePath}${data.sData}" /></div>`);

        if (dataSection.sData[0] == 'b' && dataSection.sData.startsWith('blob:')) {
            // TODO: Whats in the blob
            //ds.t = 'unavailable';
            //ds.d = '';
            return {
                path: '',
                is_base64: false
            };
        } else {
            // copy the image to _images_full_dir
            const decodedFileName = decodeURI(dataSection.sData);

            if (use_links) {
                return {
                    path: path.join(source_dir, decodedFileName),
                    is_base64: false
                }
            }

            const fileParts = path.parse(decodedFileName);
            const sourceImageFile = path.join(source_dir, decodedFileName);

            var destImageFile;
            var base;
            if (dataSection.eType == DATA_SECTION_TYPE.EMOJI) {
                base = path.join(media_folder, 'emoji');
                destImageFile = path.join(dest_dir, base);
                EnsureDirectory(destImageFile);
            } else {
                base = media_folder;
                destImageFile = path.join(dest_dir, base);
            }

            destImageFile = path.join(destImageFile, fileParts.base);

            if (!ops.overwrite && FileExists(destImageFile)) {
                LogInfo(`Skip Copy  ${sourceImageFile} > ${destImageFile}`);
            } else {

                if (!CopyFile(sourceImageFile, destImageFile)) {
                    return {
                        path: '',
                        is_base64: false
                    }
                }
            }

            return {
                path: path.join(base, fileParts.base),
                is_base64: false
            }
        }
    }
}

export type MEDIA_VIDEO_RESULT = {
    path: string;
    type: string;
    unavailable: boolean;
    external?: boolean;
}

export function processVideoDataSection(ops: {
    dataSection: DataSection,
    source_dir: string,
    dest_dir:string,
    media_folder:string,
    use_links: boolean,
    overwrite: boolean
}): MEDIA_VIDEO_RESULT {

    const {
        dataSection,
        source_dir,
        dest_dir,
        media_folder,
        use_links
    } = ops;

    // check if URL
    if (dataSection.sData[0] == 'b' && dataSection.sData.startsWith('blob:')) {
        return {
            path: dataSection.sData.substring(5), // strip blob:
            type: '',
            unavailable: false,
            external: true
        }
    }

    const decodedFileName = decodeURI(dataSection.sData);

    var extDot = decodedFileName.lastIndexOf('.');
    if (extDot < 0) {
        return {
            path: '',
            type: '',
            unavailable: true
        }
    }

    var type = decodedFileName.substring(extDot + 1).toLowerCase();

    if (use_links) {
        return {
            path: path.join(source_dir, decodedFileName),
            type: type,
            unavailable: false
        }
    }

    const fileParts = path.parse(decodedFileName);
    const sourceVideoFile = path.join(source_dir, decodedFileName);

    const base = path.join(media_folder, 'video');
    var destVideoFile = path.join(dest_dir, base);
    EnsureDirectory(destVideoFile);

    destVideoFile = path.join(destVideoFile, fileParts.base);

    if (!ops.overwrite && FileExists(destVideoFile)) {
        LogInfo(`Skip Copy  ${sourceVideoFile} > ${destVideoFile}`);
    } else {

        // copy to media folder
        if (!CopyFile(sourceVideoFile, destVideoFile)) {
            return {
                path: '',
                type: '',
                unavailable: true
            }
        }
    }

    return {
        path: path.join(base, fileParts.base),
        type: type,
        unavailable: false
    }

}