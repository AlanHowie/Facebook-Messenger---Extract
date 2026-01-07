@echo off
cls

set ROOT_DATA=%cd%
set SCRIPT_ENTRY=.\build\src\index.js

setlocal enabledelayedexpansion

PUSHD ..\App
echo Building From Source
echo Scanning Folders...

set base_dir=!ROOT_DATA!\People
set extracted_filename=Extracted.html

for /d %%F in ("!base_dir!\*") do (
    set "user=%%~nxF"
    set "dir=!base_dir!\!user!\"
    echo Processing !dir!

    for /f "tokens=*" %%A in ('dir /b /a-d "!dir!\*.htm*"') do (
        set "filename=%%A"

        if /i not "!filename!"=="!extracted_filename!" (
            echo Scanning !filename!
            echo DEBUG: --ov "!dir!!filename!"
            node !SCRIPT_ENTRY! -g html -v -l 1 --ov "!dir!!filename!" "!dir!!extracted_filename!"
            echo.
            echo.
            echo.
        )
    )
)

endlocal
POPD