@echo off
title XSX_HACKER:CMD Simulation v1.0
color 0b
mode con: cols=120 lines=36
cls

echo ============================================================================
echo   XSX_HACKER:CMD v1.0  |  Simülasyon Modu: CMD Terminal Emülatörü
echo ============================================================================
echo.

echo   [1] Terminal Başlat   |  [2] Sistemi Tarayın   |   [3] Çıkış
echo.
set /p secim=">> Seçiminizi yapın (1-3): "

if "%secim%"=="1" goto terminal-baslat
if "%secim%"=="2" goto sistem-taray
if "%secim%"=="3" goto cikis
if "%secim%"=="" goto bos-giris
echo [!] Geçersiz seçim! Lütfen 1, 2 veya 3 girin.
timeout /t 2 /nobreak >nul
goto baslangic

:terminal-baslat
cls
echo.
echo ============================================================================
echo   XSX_HACKER:CMD TERMINAL EMÜLATÖRÜ
echo ============================================================================
echo.
echo   [+] Terminal başlatılıyor...
echo   [+] Sistem kontrol ediliyor...
timeout /t 1 /nobreak >nul
echo   [+] Bağlantı kuruluyor...
timeout /t 1 /nobreak >nul
echo   [+] Yetki yükseltiliyor...
timeout /t 1 /nobreak >nul
cls

:terminal-dongu
cls
echo.
echo   Microsoft Windows [Sürüm 10.0.22631]
echo   (c) Microsoft Corporation. Tüm haklar saklıdır.
echo.
echo   C:\Users\Administrator> 
echo.
satir1="Sistem bilgileri çekiliyor..."
satir2="İşletim sistemi: Windows 10 Pro 64-bit"
satir3="Kullanıcı: Administrator"
satir4="Bellek: 16.0 GB"
satir5="İşlemci: Intel Core i7-9750H"
satir6="GPU: NVIDIA GeForce GTX 1650"

for %i in (%satir1% %satir2% %satir3% %satir4% %satir5% %satir6%) do (
    echo %~i
    timeout /t 0.5 /nobreak >nul
)

echo.
echo   C:\Users\Administrator> ipconfig
echo.
for /f "tokens=*" %a in ('ipconfig') do echo   %a
timeout /t 1 /nobreak >nul

echo.
echo   C:\Users\Administrator> netstat -an
echo.
for /f "tokens=*" %a in ('netstat -an') do echo   %a
timeout /t 1 /nobreak >nul

echo.
echo   C:\Users\Administrator> tasklist
echo.
for /f "tokens=*" %a in ('tasklist') do echo   %a
timeout /t 1 /nobreak >nul

echo.
echo   [+] Terminal kapatmak için Ctrl+C ya basın...
echo.

goto terminal-dongu

:sistem-taray
cls
echo.
echo ============================================================================
echo   SİSTEM TARAYICI MODU
echo ============================================================================
echo.
echo   [+] Tarayımcı modu başlatılıyor...
echo   [+] Ağ bazlı tarama yapılıyor...
timeout /t 1 /nobreak >nul
echo   [+] Portlar taranıyor...
timeout /t 1 /nobreak >nul
echo   [1] Port 22 (SSH) - Açık
timeout /t 0.5 /nobreak >nul
echo   [2] Port 80 (HTTP) - Açık
timeout /t 0.5 /nobreak >nul
echo   [3] Port 443 (HTTPS) - Açık
timeout /t 0.5 /nobreak >nul
echo   [4] Port 3389 (RDP) - Kapalı
timeout /t 0.5 /nobreak >nul
echo   [5] Port 25 (SMTP) - Açık
timeout /t 0.5 /nobreak >nul
echo.
echo   [+] Tarama tamamlandı!
echo   [+] Açık portlar: 22, 80, 443, 25
echo.
timeout /t 2 /nobreak >nul
goto baslangic

:cikis
cls
echo.
echo ============================================================================
echo   [X] ÇIKIŞ YAPILIYOR...
echo ============================================================================
echo.
echo   [+] Sistem kapatılıyor...
timeout /t 1 /nobreak >nul
echo   [+] Bağlantılar kapatılıyor...
timeout /t 1 /nobreak >nul
echo   [+] Bellek temizleniyor...
timeout /t 1 /nobreak >nul
echo   [+] Çıkış yapıldı. Güvenli yolda kalın!
echo.
exit /b 0

:bos-giris
echo [!] Lütfen bir seçim yapın!
timeout /t 2 /nobreak >nul
goto baslangic

:baslangic
cls
echo ============================================================================
echo   XSX_HACKER:CMD Simulation v1.0
echo ============================================================================
echo.
echo   [1] Terminal Başlat   |  [2] Sistemi Tarayın   |   [3] Çıkış
echo.
set /p secim=">> Seçiminizi yapın (1-3): "
goto secim-yap