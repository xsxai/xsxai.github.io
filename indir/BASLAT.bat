@echo off
setlocal EnableExtensions

rem BASLAT.bat kok klasorde veya indir klasorunde calistirilabilir.
rem Once bulundugu klasorde, sonra bir ust klasorde BASLAT.html arar.
set "ROOT="
for %%R in ("%~dp0.") do if exist "%%~fR\BASLAT.html" set "ROOT=%%~fR"
if not defined ROOT for %%R in ("%~dp0..") do if exist "%%~fR\BASLAT.html" set "ROOT=%%~fR"
if not defined ROOT goto nofile

set "TARGET=file:///%ROOT:\=/%/BASLAT.html?installed=1"
set "PROFILE=%LOCALAPPDATA%\XSXAI\ChromeProfile"
set "BROWSER="

if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "BROWSER=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if not defined BROWSER if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined BROWSER if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

if defined BROWSER goto app

rem Tarayici yolu bulunamadiysa varsayilan tarayicida ac; hata gosterme.
start "" "%TARGET%"
goto done

:app
start "" "%BROWSER%" --app="%TARGET%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check --window-size=1440,900

:done
endlocal
exit /b 0

:nofile
echo BASLAT.html bulunamadi.
echo ZIP dosyasini once "Tumunu ayikla" ile cikartin, sonra BASLAT.bat dosyasini calistirin.
pause
exit /b 1
