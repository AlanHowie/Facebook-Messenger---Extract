@echo off
SetLocal EnableDelayedExpansion
set extracted_filename=Extracted.html
set zip_folder=Zipped
cls

IF NOT EXIST "%zip_folder%" (
	echo Creating Dir: %zip_folder%
	mkdir "%zip_folder%"
)

for /f "tokens=*" %%a in (people.txt) do (
	set person=%%a
	set zip_dest=!zip_folder!\!person!.zip
  
	echo Compressing "!person!" to "!zip_dest!"
  
	IF EXIST "!zip_dest!" (
		echo Removing existing "!zip_dest!"
		del "!zip_dest!"
	)
  
	set dir=.\People\!person!
	@echo Processing !dir!
	FOR /F "TOKENS=*" %%A IN ('DIR /b /a-d "!dir!\*.htm*"') DO (
		set filename=%%A
		if NOT "!filename!" == "!extracted_filename!" (
			@echo Scanning !dir!\!filename!		
			echo ..\App\fbmextract.exe -g html -v -l 1 --ov "!dir!\!filename!" "!dir!\!extracted_filename!"
			powershell Compress-Archive "'!dir!'" "'!zip_dest!'"
			@echo .
			@echo .
			@echo .
		)
	)
    
  rem powershell Compress-Archive ".\Aiden Shaw" "Aiden Shaw.zip"
)


:end