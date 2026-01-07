@echo off
SetLocal EnableDelayedExpansion
set zip_folder=Zipped
set upload_folder=I:\My Drive\People\Charlen Morton\Facebook Logs
cls

IF NOT EXIST "%zip_folder%" (
	echo Zip folder does not exist: %zip_folder%
	goto end
)

IF NOT EXIST "%upload_folder%" (
	echo Upoad folder does not exist: %upload_folder%
	goto end
)

FOR /F "TOKENS=*" %%A IN ('DIR /b /a-d "!zip_folder!\*.zip*"') DO (
	set filename=%%A
	@echo Moving "!zip_folder!\!filename!" to "%upload_folder%\!filename!"
	mv -f "!zip_folder!\!filename!" "%upload_folder%\!filename!"
)



:end