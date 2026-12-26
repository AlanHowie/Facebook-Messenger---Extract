

type GLOBALS_T = {
    IS_LIVE_RELOAD: boolean;
    IS_DEBUG: boolean;
    LOG_LEVEL: number;
}
export enum LOG_LEVEL {
    NONE = -1,
    MIN,
    BASIC,
    INFO,
    DEBUG
}

export var GLOBALS: GLOBALS_T = {
    IS_LIVE_RELOAD: false,
    IS_DEBUG: false,
    LOG_LEVEL: 0
}

export function LogMinimum(...strs: string[]) {
    if (GLOBALS.LOG_LEVEL >= LOG_LEVEL.MIN) {
        for (let l of strs)
            console.log(l);
    }
}

export function LogBasic(...strs: string[]) {
    if (GLOBALS.LOG_LEVEL >= LOG_LEVEL.BASIC) {
        for (let l of strs)
            console.log(l);
    }
}

export function LogInfo(...strs: string[]) {
    if (GLOBALS.LOG_LEVEL >= LOG_LEVEL.INFO) {
        for (let l of strs)
            console.info(l);
    }
}

export function LogDebug(...strs: string[]) {
    if (GLOBALS.LOG_LEVEL >= LOG_LEVEL.DEBUG) {
        for (let l of strs)
            console.debug(l);
    }
}