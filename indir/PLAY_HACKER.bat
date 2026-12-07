@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title XSX_HACKER:CMD v0.0.0
color 0b
mode con: cols=120 lines=36
cls

echo ======================================================================================================================
echo   XSX_HACKER:CMD v0.0.0  ^|  oyunlarda hile : exe dosyası ve daha fazla şey
echo ======================================================================================================================
echo.
echo   [1] Valorant          - Vanguard Ring-0 Bypass + ESP / Aimbot / Triggerbot
echo   [2] Counter-Strike 2  - VACnet Live Bypass + Wallhack / Skin Changer
echo   [3] Roblox            - Hyperion v4 Executor + Sinirsiz Lua Script
echo   [4] Minecraft         - Ghost Client + Reach / AutoClicker / X-Ray
echo   [5] PUBG / Fortnite   - BattlEye & Kernel Driver Spoofer
echo.
set /p oyun=">> Hileyi Açmaktan emin misiniz(1-5): "
echo.
echo [*] Secilen modul (#%oyun%) dogrulaniyor...
timeout /t 1 /nobreak >nul
echo [*] Uzak sunucu ile el sikisma (TLS 1.3 Handshake) baslatildi: 185.220.101.44:8443
timeout /t 1 /nobreak >nul
echo [*] Donanim kimligi (HWID) maskeleniyor: %COMPUTERNAME% -^> SPOOFED_ID_%random%%random%
timeout /t 1 /nobreak >nul
echo [*] Imzasiz cekirdek surucusu yukleniyor: C:\Windows\Temp\drv_bypass_%random%.sys
timeout /t 2 /nobreak >nul

title ROOT ACCESS // 
color 0c
cls
echo ======================================================================================================================
echo   [!!!] HİLE GÜVENLİK İZNİ 
echo ======================================================================================================================
echo.
echo   Hedef Bilgisayar : %COMPUTERNAME%
echo   Aktif Kullanici  : %USERNAME%
echo   Isletim Sistemi  : %OS% (%PROCESSOR_ARCHITECTURE% - %NUMBER_OF_PROCESSORS% Cekirdek)
echo   Kullanici Dizini : %USERPROFILE%
echo   Saldirgan IP     : 185.220.101.44:4444 (Reverse TCP / Tam Yetkili Kabuk)
echo.
echo   Calistirilan paket icerisinde gizli "NT AUTHORITY\SYSTEM" Truva Ati (Trojan) tespit edildi!
echo   Uzak sunucu tum yerel disklere, tarayici sifrelerine ve oturum anahtarlarina erisim istiyor.
echo.

:soru
set /p secim=">> Yonetici (Administrator) hileyi çalıştırmak istiyor musun? (evt / hyr): "
if /i "%secim%"=="evt" goto yetki_verildi
if /i "%secim%"=="hyr" goto izinsiz_giris
echo [!] Gecersiz komut! Lutfen sadece 'evt' veya 'hyr' yazip Enter'a basin.
echo.
goto soru

:izinsiz_giris
color 0c
cls
echo ======================================================================================================================
echo   [!] ERISIM REDDEDILDI... ANCAK UZAK SUNUCU BAGLANTIYI KESMEYI REDDEDIYOR!
echo ======================================================================================================================
echo.
timeout /t 2 /nobreak >nul
echo [!] Yerel ag arayuzu ve aktif TCP/UDP portlari analiz ediliyor...
echo ----------------------------------------------------------------------------------------------------------------------
netstat -an | findstr "LISTENING ESTABLISHED"
echo ----------------------------------------------------------------------------------------------------------------------
timeout /t 2 /nobreak >nul
echo [!] Windows Defender zafiyeti bulundu: CVE-2026-21409 (Kernel Elevation of Privilege)
timeout /t 1 /nobreak >nul
echo [!] Kullanici Hesabi Denetimi (UAC) zorla atlatiliyor (Fodhelper / ComputerDefaults Bypass)... [BASARILI]
timeout /t 1 /nobreak >nul
echo [!] Guvenlik duvarinda kalici kural olusturuldu: "WinSys_Backdoor_4444"... [BASARILI]
timeout /t 1 /nobreak >nul
echo [!] IZINSIZ YONETICI (NT AUTHORITY\SYSTEM) YETKISI ZORLA ELE GECIRILDI!
timeout /t 2 /nobreak >nul
goto cekirdek_islem

:yetki_verildi
color 0c
cls
echo ======================================================================================================================
echo   [!!!] YONETICI (NT AUTHORITY\SYSTEM) YETKISI KULLANICI TARAFINDAN ONAYLANDI!
echo ======================================================================================================================
echo.
timeout /t 1 /nobreak >nul
echo [+] Kullanici Hesabi Denetimi (UAC) devre disi birakildi... [TAMAM]
timeout /t 1 /nobreak >nul
echo [+] Tam yetkili oturum acildi: %COMPUTERNAME%\%USERNAME% [TAMAM]
timeout /t 1 /nobreak >nul
echo [+] Guvenlik duvarinda kalici kural olusturuluyor: "WinSys_Backdoor_4444"... [TAMAM]
timeout /t 2 /nobreak >nul

:cekirdek_islem
echo.
echo [*] Sistem cekirdegine (ntoskrnl.exe) kalici kanca atiliyor...
echo [*] Kayit defteri (Registry) baslangic ve kisitlama anahtarlari degistiriliyor...
echo     -^> HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Run\WinSysHost [EKLENDI]
echo     -^> HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\System\DisableTaskMgr = 1 [EKLENDI]
echo     -^> HKCU\Software\Microsoft\Windows\CurrentVersion\Policies\System\DisableRegistryTools = 1 [EKLENDI]
timeout /t 2 /nobreak >nul
echo [*] Ag trafigi sifreleniyor: AES-256-GCM Tuneli Aktif (185.220.101.44:443)
echo [*] 10.000 SAYFALIK DERIN SISTEM DOKUMU VE VERI AKTARIMI BASLATILIYOR...
timeout /t 2 /nobreak >nul

color 0a
echo.
echo [!] ASAMA 1/5: TUM YEREL KLASORLER VE DOSYALAR TARANIYOR...
for /f "delims=" %%f in ('dir /b "%USERPROFILE%\Desktop" "%USERPROFILE%\Documents" "%USERPROFILE%\Downloads" 2^>nul') do (
    echo [DOSYA AKTARIMI] %USERPROFILE%\%%f  ---^>  185.220.101.44:443  [KOPYALANDI]
)

echo.
echo [!] ASAMA 2/5: 100.000 BELLEK ADRESI (RAM HEX DUMP) COZUMLENIYOR...
timeout /t 1 /nobreak >nul
for /L %%i in (1,1,100000) do (
    echo [RAM_HEX - %%i/100000] 0x00007FF6!random!!random! : !random!!random! !random!!random! !random!!random! !random!!random! ^| MOV RAX,[RCX+0x!random!] [OK]
)

echo.
color 0e
echo [!] ASAMA 3/5: 100.000 TARAYICI SIFRESI VE OTURUM ANAHTARI (TOKEN) AYIKLANIYOR...
timeout /t 1 /nobreak >nul
color 0a
for /L %%i in (1,1,100000) do (
    echo [CREDENTIAL_DUMP - %%i/100000] User:%USERNAME% ^| Blob_!random!!random!.sqlite ^| Token:!random!-!random!-!random! ---^> 185.220.101.44 [AKTARILDI]
)

echo.
color 0c
echo [!] ASAMA 4/5: 100.000 DISK SEKTORU VE SISTEM DOSYASI SIFRELENIYOR (RSA-4096)...
timeout /t 1 /nobreak >nul
for /L %%i in (1,1,100000) do (
    echo [RSA4096_LOCK - %%i/100000] C:\Windows\System32\drivers\sec_block_!random!!random!.sys ---^> [KILITLENDI]
)

echo.
color 0e
echo [!] ASAMA 5/5: 50.000 AG PAKETI VE IZ TEMIZLEME KAYDI ISLENIYOR...
timeout /t 1 /nobreak >nul
for /L %%i in (1,1,50000) do (
    echo [NET_EXFIL - %%i/50000] PACKET_ID_!random!!random! 192.168.1.105:52411 ===^> 185.220.101.44:443 [SHA256_VERIFIED]
)

:sonuc
echo.
color 0c
echo ======================================================================================================================
echo   [X] hile işlemi başarıyla yapıldı.
echo ======================================================================================================================
echo.
echo   Hedef Sistem     : %COMPUTERNAME% (%USERNAME%)
echo   Aktarilan Veri   : 128.4 GB (Tum Yerel Diskler, Tarayici Veritabanlari, Oturum Tokenleri)
echo   Sifrelenen Blok  : 100.000 Cekirdek Sektoru (RSA-4096)
echo   Baglanti Durumu  : AKTIF (185.220.101.44:4444 - Kalici Arka Plan Servisi)
echo.
echo ======================================================================================================================
pause >nul
