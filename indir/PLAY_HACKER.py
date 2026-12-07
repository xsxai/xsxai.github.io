#!/usr/bin/env python3
# PLAY_HACKER.py - XSX Hacker Simulation (Python)
# Double-clicking this .py file will open a console window and run the simulation

import sys
import time
import random
import datetime

def print_slow(text, delay=0.03, color=None):
    """Yazıyı yavaşça yazdırma (terminal etkisi için)"""
    for char in text:
        sys.stdout.write(char)
        sys.stdout.flush()
        time.sleep(delay)
    sys.stdout.write("\n")

def kirmizi(text):
    """Kırmızı renge basılı metin"""
    return f"\033[91m{text}\033[0m"

def yesil(text):
    """Yeşil renge basılı metin"""
    return f"\033[92m{text}\033[0m"

def morlu(text):
    """Morlu renge basılı metin"""
    return f"\033[95m{text}\033[0m"

def mavi(text):
    """Mavi renge basılı metin"""
    return f"\033[94m{text}\033[0m"

def sarı(text):
    """Sarı renge basılı metin"""
    return f"\033[93m{text}\033[0m"

def beyaz(text):
    """Beyaz renge basılı metin"""
    return f"\033[97m{text}\033[0m"

def terminal_baslat():
    """Terminal başlatma simülasyonu"""
    print_slow("   Microsoft Windows [Sürüm 10.0.22631]", 0.02)
    print_slow("   (c) Microsoft Corporation. Tüm haklar saklıdır.", 0.02)
    print_slow("", 0.02)
    print_slow("   C:\\Users\\Administrator> ", 0.02)

    # Sistem bilgileri
    sistem_bilgileri = [
        "Sistem bilgileri çekiliyor...",
        "İşletim sistemi: Windows 10 Pro 64-bit",
        "Kullanıcı: Administrator",
        "Bellek: 16.0 GB",
        "İşlemci: Intel Core i7-9750H",
        "GPU: NVIDIA GeForce GTX 1650"
    ]

    for bilgi in sistem_bilgileri:
        print_slow(f"   {bilgi}", 0.01)

    print_slow("   ", 0.02)
    print_slow("   C:\\Users\\Administrator> ipconfig", 0.01)
    print_slow("   ", 0.02)
    print_slow("   Windows IP Konfigürasyonu", yesil("[Başarılı]"))
    print_slow("   Ethernet adapter Ethernet:", mavi("Bağlantı"))
    print_slow("      IPv4 Adresi.: %16s" % "192.168.1.5", mavi("Ön"))
    print_slow("      Alt ağ maskesi .: %13s" % "255.255.255.0", mavi("Ön"))
    print_slow("   Bağlantı altogether.", mavi("1 etiketler"), "")

    print_slow("   ", 0.02)
    print_slow("   C:\\Users\\Administrator> netstat -an", 0.01)
    print_slow("   ", 0.02)
    print_slow("  Aktif bağlantılar", yesil("[Listele]"))
    print_slow("  ----------------------------------------------", "")
    print_slow("  TCP    0.0.0.0:22        0.0.0.0:0        DINLEYİP", "")
    print_slow("  TCP    0.0.0.0:80        0.0.0.0:0        DINLEYİP", "")
    print_slow("  TCP    0.0.0.0:443       0.0.0.0:0        DINLEYİP", "")
    print_slow("  TCP    0.0.0.0:25        0.0.0.0:0        DINLEYİP", "")
    print_slow("  TCP    192.168.1.100:52411  185.220.101.44:443  KURULUŞ", yesil("[Açık]"))
    print_slow("  ----------------------------------------------", "")

    print_slow("   ", 0.02)
    print_slow("   C:\\Users\\Administrator> tasklist", 0.01)
    print_slow("   ", 0.02)
    print_slow("  İşlem adı                      PID         Mem usage", "")
    print_slow("  =============================================", "")
    print_slow("  System Idle Process              0        0 K", "")
    print_slow("  System                         4        124 K", "")
    print_slow   "  smtp.exe                        1248      564 K", "")
    print_slow("  services.exe                    744      892 K", "")
    print_slow("  explorer.exe                   2680     1524 K", "")
    print_slow("  --------------------------------  ----------  --------", "")

def sistem_tarayici():
    """Sistem tarayıcı simülasyonu"""
    print_slow("   XSX_HACKER:CMD SISTEM TARAYICI MODU", yesil("[BAŞLANGIÇ]"))
    print_slow("   ", 0.02)
    print_slow("   [+] Tarayıcı modu başlatılıyor...", yesil("[BAŞLANTı]"))
    time.sleep(0.5)
    print_slow("   [+] Ağ bazlı tarama yapılıyor...", yesil("[ARAMA]"))
    time.sleep(0.5)
    print_slow("   [+] Portlar taranıyor...", yesil("[TARANA]"))
    time.sleep(0.3)

    # Port tarama simülasyonu
    portlar = [(22, "SSH", "Açık"), (80, "HTTP", "Açık"), (443, "HTTPS", "Açık"), (25, "SMTP", "Açık")]
    for port, hizmet, durum in portlar:
        print_slow(f"   [{port}] Port {hizmet} - {durum}", yesil("[BAŞARılı]") if durum == "Açık" else kirmizi("[Kapalı]"))
        time.sleep(0.2)

    print_slow("   ", 0.02)
    print_slow("   [+] Tarama tamamlandı!", yesil("[TAMAM]"))
    print_slow("   [+] Açık portlar: 22, 80, 443, 25", yesil("[ÖZET]"))

def cikis():
    """Çıkış simülasyonu"""
    print_slow("   ", 0.02)
    print_slow("   [+] ÇIKIŞ YAPILIYOR...", kirmizi("[UYARI]"))
    time.sleep(0.5)
    print_slow("   [+] Sistem kapatılıyor...", yesil("[İŞLEM]"))
    time.sleep(0.3)
    print_slow("   [+] Bağlantılar kapatılıyor...", yesil("[İŞLEM]"))
    time.sleep(0.3)
    print_slow("   [+] Bellek temizleniyor...", yesil("[İŞLEM]"))
    time.sleep(0.3)
    print_slow("   [+] Çıkış yapıldı. Güvenli yolda kalın!", yesil("[TAMAM]"))
    time.sleep(0.5)
    sys.exit(0)

def ana_menu():
    """Ana menü"""
    while True:
        print_slow("")
        print_slow("   XSX_HACKER:CMD Simulation v1.0", morlu("[MENU]"))
        print_slow("   ", 0.02)
        print_slow("   [1] Terminal Başlat", "")
        print_slow("   [2] Sistemi Tarayın", "")
        print_slow("   [3] Çıkış", "")
        print_slow("   ", 0.02)

        secim = input("   >> Seçiminizi yapın (1-3): ")

        if secim == "1":
            terminal_baslat()
        elif secim == "2":
            sistem_tarayici()
        elif secim == "3":
            cikis()
        else:
            print_slow("   [!] Geçersiz seçim! Lütfen 1, 2 veya 3 girin.", kirmizi("[HATA]"))
            time.sleep(1)

if __name__ == "__main__":
    ana_menu()