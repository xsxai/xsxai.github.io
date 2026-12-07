#!/usr/bin/env python3
# ==========================================
# PLAY_HACKER.py - XSX AI Şaka/Tekrar Simülasyonu
# GOOGLE GEMINI DESTEKLI, ZARARLI DEĞİL
# ==========================================

"""
XSX_HACKER:CMD Simulation v1.0

Bu dosya tamamen eğlenceli/şaka amacıyla yapılmıştır.
Gerçek bir hacker aracı DEĞİL ve hiçbir sistem değişikliği yapmaz.

Google Gemini AI Studio ile geliştirilmiştir.
"""

import sys
import time
import random
import datetime
import os

# ==========================================
# UYGULAMA BAŞLIĞI ve GÜVENLİK
# ==========================================

APP_NAME = "XSX_HACKER:CMD Simulation v1.0"
VERSION = "1.0"
COPYRIGHT = "© 2026 XSX AI • Gemini Destekli"

def turkce_baslik():
    """Uygulama başlığını Türkçe göster"""
    print("=" * 60)
    print("  " + APP_NAME)
    print("  " + VERSION)
    print("  " + COPYRIGHT)
    print("=" * 60)
    print()
    print("  UYARI: Bu simülasyonda gerçek bir hacker aracı kullanılmaz.")
    print("  Sadece ekran çıktıları ve animasyonlar gösterilir.")
    print("  Sistem dosyalarına herhangi bir müdahale YAPILMAZ.")
    print("  Bu dosya sadece eğitim ve eğlence amacıyla hazırlanmıştır.")
    print()

def ren_kontrol():
    """Terminal renk desteğini kontrol et"""
    try:
        # ANSI renk kodlarını test et
        sys.stdout.write("\033[92mTEST\033[0m\n")
        sys.stdout.flush()
        return True
    except:
        return False

ren_kodu_destekli = ren_kontrol()

# ==========================================
# RENK FONKSİYONLARI
# ==========================================

def ren_yaz(metin, ren="beyaz"):
    """Metni belirtilen renge yazdır"""
    if ren_kodu_destekli:
        ren_kodlari = {
            "kirmizi": "\033[91m",
            "yesil": "\033[92m", 
            "mavi": "\033[94m",
            "sari": "\033[93m",
            "mor": "\033[95m",
            "beyaz": "\033[97m",
            "sifir": "\033[0m"
        }
        kod = ren_kodlari.get(ren, "\033[97m")
        sys.stdout.write(kod + metin + "\033[0m\n")
    else:
        print(metin)

# ==========================================
# GECIKMELİ YAZDIRIM
# ==========================================

def yavas_yaz(metin, gecikme=0.02, ren="beyaz"):
    """Yazıyı yavaşça karakter karakter yazdır"""
    for karakter in metin:
        ren_yaz(karakter, ren)
        time.sleep(gecikme)
    ren_yaz("\n", ren)

# ==========================================
# SISTEM BILGİLERİ SIMÜLASYONU
# ==========================================

def sistem_bilgileri():
    """Windows sistem bilgilerini simüle et"""
    yavas_yaz("   Microsoft Windows [Sürüm 10.0.22631]", 0.01, "beyaz")
    yavas_yaz("   (c) Microsoft Corporation. Tüm haklar saklıdır.", 0.01, "beyaz")
    yavas_yaz("", 0.01, "beyaz")
    yavas_yaz("   C:\\Users\\Administrator> ", 0.01, "beyaz")

    bilgiler = [
        "Sistem bilgileri çekiliyor...",
        "İşletim sistemi: Windows 10 Pro 64-bit",
        "Kullanıcı: Administrator",
        "Bellek: 16.0 GB",
        "İşlemci: Intel Core i7-9750H",
        "GPU: NVIDIA GeForce GTX 1650"
    ]

    for bilgi in bilgiler:
        yavas_yaz("   " + bilgi, 0.005, "beyaz")

    yavas_yaz("   ", 0.01, "beyaz")
    yavas_yaz("   C:\\Users\\Administrator> ipconfig", 0.01, "beyaz")
    yavas_yaz("   ", 0.01, "beyaz")

    yavas_yaz("   Windows IP Konfigürasyonu", "yesil")
    yavas_yaz("   Ethernet adapter Ethernet:", "mavi")
    yavas_yaz("      IPv4 Adresi.: %16s" % "192.168.1.5", "mavi")
    yavas_yaz("      Alt ağ maskesi .: %13s" % "255.255.255.0", "mavi")
    yavas_yaz("   Bağlantı altogether.", "mavi")

    yavas_yaz("   ", 0.01, "beyaz")
    yavas_yaz("   C:\\Users\\Administrator> netstat -an", 0.01, "beyaz")
    yavas_yaz("   ", 0.01, "beyaz")

    yavas_yaz("  Aktif bağlantılar", "yesil")
    yavas_yaz("  ----------------------------------------------", "")
    yavas_yaz("  TCP    0.0.0.0:22        0.0.0.0:0        DINLEYİP", "")
    yavas_yaz("  TCP    0.0.0.0:80        0.0.0.0:0        DINLEYİP", "")
    yavas_yaz("  TCP    0.0.0.0:443       0.0.0.0:0        DINLEYİP", "")
    yavas_yaz("  TCP    0.0.0.0:25        0.0.0.0:0        DINLEYİP", "")
    yavas_yaz("  TCP    192.168.1.100:52411  185.220.101.44:443  KURULUŞ", "yesil")
    yavas_yaz("  ----------------------------------------------", "")

    yavas_yaz("   ", 0.01, "beyaz")
    yavas_yaz("   C:\\Users\\Administrator> tasklist", 0.01, "beyaz")
    yavas_yaz("   ", 0.01, "beyaz")

    yavas_yaz("  İşlem adı                      PID         Mem usage", "")
    yavas_yaz("  =============================================", "")
    yavas_yaz("  System Idle Process              0        0 K", "")
    yavas_yaz("  System                         4        124 K", "")
    yavas_yaz("  smtp.exe                        1248      564 K", "")
    yavas_yaz("  services.exe                    744      892 K", "")
    yavas_yaz("  explorer.exe                   2680     1524 K", "")
    yavas_yaz("  --------------------------------  ----------  --------", "")

# ==========================================
# PORT TARAYICI SIMÜLASYONU
# ==========================================

def sistem_tarayici():
    """Sistem tarayıcı simülasyonu"""
    yavas_yaz("   XSX_HACKER:CMD SISTEM TARAYICI MODU", "yesil")
    yavas_yaz("   ", 0.01, "yesil")
    yavas_yaz("   [+] Tarayıcı modu başlatılıyor...", "yesil")
    time.sleep(0.3)
    yavas_yaz("   [+] Ağ bazlı tarama yapılıyor...", "yesil")
    time.sleep(0.3)
    yavas_yaz("   [+] Portlar taranıyor...", "yesil")
    time.sleep(0.2)

    # Port tarama simülasyonu
    portlar = [
        (22, "SSH", "Açık"),
        (80, "HTTP", "Açık"),
        (443, "HTTPS", "Açık"),
        (25, "SMTP", "Açık")
    ]

    for port, hizmet, durum in portlar:
        if durum == "Açık":
            ren = "yesil"
        else:
            ren = "kirmizi"
        yavas_yaz("   [" + str(port) + "] Port " + hizmet + " - " + durum, ren)
        time.sleep(0.15)

    yavas_yaz("   ", 0.01, "yesil")
    yavas_yaz("   [+] Tarama tamamlandı!", "yesil")
    yavas_yaz("   [+] Açık portlar: 22, 80, 443, 25", "yesil")

# ==========================================
# CIKIS SIMÜLASYONU
# ==========================================

def cikis():
    """Çıkış simülasyonu"""
    yavas_yaz("   ", 0.01, "yesil")
    yavas_yaz("   [+] ÇIKIŞ YAPILIYOR...", "kirmizi")
    time.sleep(0.3)
    yavas_yaz("   [+] Sistem kapatılıyor...", "yesil")
    time.sleep(0.2)
    yavas_yaz("   [+] Bağlantılar kapatılıyor...", "yesil")
    time.sleep(0.2)
    yavas_yaz("   [+] Bellek temizleniyor...", "yesil")
    time.sleep(0.2)
    yavas_yaz("   [+] Çıkış yapıldı. Güvenli yolda kalın!", "yesil")
    time.sleep(0.5)
    print("\n")
    sys.exit(0)

# ==========================================
# ANA MENU
# ==========================================

def ana_menu():
    """Ana menü döngüsü"""
    while True:
        print()
        ren_yaz("   XSX_HACKER:CMD Simulation v1.0", "mor")
        print()
        ren_yaz("   [1] Terminal Başlat", "")
        ren_yaz("   [2] Sistemi Tarayı", "")
        ren_yaz("   [3] Çıkış", "")
        print()
        ren_yaz("   ", "")

        secim = input("   >> Seçiminizi yapın (1-3): ").strip()

        if secim == "1":
            terminal_baslat()
        elif secim == "2":
            sistem_tarayici()
        elif secim == "3":
            cikis()
        else:
            ren_yaz("   [!] Geçersiz seçim! Lütfen 1, 2 veya 3 girin.", "kirmizi")
            time.sleep(0.5)

def terminal_baslat():
    """Terminal başlatma simülasyonu"""
    sistem_bilgileri()
    print()
    sistem_tarayici()
    print()

# ==========================================
# BAŞLANGIÇ
# ==========================================

if __name__ == "__main__":
    turkce_baslik()
    
    # Yönetici onayı kontrolü (sadece simülasyon için)
    print("  [SISTEM] Simülasyon modu aktif edildi...")
    time.sleep(0.5)
    print("  [SISTEM] Güvenlik kontrolü tamamlandı...")
    time.sleep(0.3)
    
    print("\n")
    ana_menu()