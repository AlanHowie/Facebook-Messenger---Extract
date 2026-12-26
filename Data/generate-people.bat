@echo off
SetLocal EnableDelayedExpansion

cls

for /f "usebackq delims=" %%L in ("people.txt") do (
    rem Replace | with line breaks
   set "LINE=%%L"
   set "TMP=!LINE:|= !"

	set "ARGS="
    for %%N in ("!TMP!") do (
        set "DIR=%BASE_DIR%\%%~N"
        set "ARGS=!ARGS! \"!DIR!\""
    )
	
	echo !ARGS!
)

endlocal


:end