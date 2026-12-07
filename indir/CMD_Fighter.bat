@echo off
chcp 65001 >nul
title XSX ASCII FIGHTER - 50 LEVEL ARENA
echo.
echo ==========================================================================
echo   XSX ASCII FIGHTER - 50 LEVEL ARENA
echo ==========================================================================
echo.
echo  [1] Oyunu Baslat
echo  [2] Kurallari ve Kontrolleri Gor
echo  [3] Cikis
echo.
set /p secim=">> Seciminizi yapin (1-3): "

if "%secim%"=="1" goto baslat
if "%secim%"=="2" goto kurallar
if "%secim%"=="3" exit /b
echo [!] Gecersiz secim!
timeout /t 2 /nobreak >nul
goto secim_yap

:baslat
cls
echo.
echo XSX ASCII FIGHTER - 50 LEVEL ARENA yukleniyor...
timeout /t 1 /nobreak >nul
powershell.exe -NoLogo -ExecutionPolicy Bypass -File "%~f0.ps1"
goto son

:kurallar
cls
echo.
echo XSX ASCII FIGHTER KURALLARI
echo.
echo  Kontroller:
echo.
echo   W - Zipla
echo   A/D - Ileri/geri hareket
echo   F - Yumruk
echo   G - Tekme
echo   S - Savunma
echo   E - Ozel Saldiri
echo.
echo  Amac:
echo.
echo   50 seviyeli arena'da rakipleri yendiginizde level artar.
echo   Kayit dosyasi: CMD_KAYET (kaldigin levelden devam eder).
echo.
echo  Kullanim:
echo.
echo   - Oyun baslatildiktari her seviye sonunda kaydedilir.
echo   - ESC tusuyla menusune donebilirsiniz.
echo   - Alt+Enter ile tam ekran/a cikis yapabilirsiniz.
echo.
echo  Baslamak icin bir tusa basin...
timeout /t 3 /nobreak >nul
goto secim_yap

:son
echo.
echo Oyun kapatiliyor...
timeout /t 1 /nobreak >nul