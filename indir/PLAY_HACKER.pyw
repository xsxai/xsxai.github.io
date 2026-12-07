#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PLAY_HACKER.pyw - XSX AI Şaka/Hile Simülasyonu
Google Gemini destekli, sadece gösterim amacıyla yapılmıştır.
"""

import tkinter as tk
from tkinter import messagebox
import random
import datetime
import time
import sys

# ==========================================
# UYGULAMA AYARLARI
# ==========================================

root = tk.Tk()
root.title("XSX_HACKER:CMD v1.0 - Simulation")
root.geometry("1000x650")
root.minsize(800, 500)
root.configure(bg="#000000")

BG = "#000000"
WHITE = "#c0c0c0"
GREEN = "#00ff55"
RED = "#ff3030"
YELLOW = "#ffe600"
BLUE = "#00b7ff"
PURPLE = "#b000ff"
GRAY = "#777777"

# ==========================================
# ANİMASYON DEĞİŞKENLERİ
# ==========================================

islem_basladi = False
islem_bitti = False
uyari_gosterildi = False
mesaj_index = 0
session_start = time.time()

# ==========================================
# AÇILIS EKRANI
# ==========================================

acilis = tk.Frame(root, bg=BG)
acilis.pack(fill="both", expand=True)

logo = tk.Label(
    acilis,
    text="XSX_HACKER:CMD v1.0",
    fg=RED,
    bg=BG,
    font=("Consolas", 36, "bold")
)
logo.pack(pady=(65, 8))

tk.Label(
    acilis,
    text="SİMÜLASYON MODU",
    fg=GREEN,
    bg=BG,
    font=("Consolas", 14)
).pack(pady=5)

tk.Label(
    acilis,
    text="Sadece görsel эффект amaçlı - Zararlı yazılım DEĞİL",
    fg=YELLOW,
    bg=BG,
    font=("Consolas", 10)
).pack(pady=5)

durum = tk.Label(
    acilis,
    text="SİSTEM HAZIRLANIYOR...",
    fg=YELLOW,
    bg=BG,
    font=("Consolas", 12, "bold")
)
durum.pack(pady=(35, 10))

yuzde = tk.Label(
    acilis,
    text="%0",
    fg=GREEN,
    bg=BG,
    font=("Consolas", 12, "bold")
)
yuzde.pack()

bar_canvas = tk.Canvas(
    acilis,
    width=500,
    height=18,
    bg="#151515",
    highlightthickness=1,
    highlightbackground=GREEN
)
bar_canvas.pack(pady=12)

bar = bar_canvas.create_rectangle(
    0, 0, 0, 18,
    fill=GREEN,
    outline=""
)

baslat_btn = tk.Button(
    acilis,
    text="BAŞLAT",
    font=("Consolas", 15, "bold"),
    fg="black",
    bg=GREEN,
    activebackground="#00cc44",
    activeforeground="black",
    width=18,
    relief="flat",
    state="disabled"
)
baslat_btn.pack(pady=25)

tk.Label(
    acilis,
    text="XSX AI • Gemini Destekli • Sadece Simülasyon",
    fg=GRAY,
    bg=BG,
    font=("Consolas", 9)
).pack(side="bottom", pady=20)

# ==========================================
# TERMINAL EKRANI
# ==========================================

terminal_frame = tk.Frame(root, bg=BG)

ust = tk.Frame(terminal_frame, bg="#151515")
ust.pack(fill="x")

tk.Label(
    ust,
    text="  C:\\WINDOWS\\SYSTEM32\\CMD.EXE",
    fg=WHITE,
    bg="#151515",
    font=("Consolas", 10, "bold")
).pack(side="left", pady=8)

tk.Label(
    ust,
    text="XSX_HACKER",
    fg=RED,
    bg="#151515",
    font=("Consolas", 10, "bold")
).pack(side="right", padx=15)

ekran = tk.Text(
    terminal_frame,
    bg=BG,
    fg=GREEN,
    insertbackground=GREEN,
    font=("Consolas", 10),
    relief="flat",
    wrap="word",
    padx=12,
    pady=12,
    state="disabled",
    cursor="arrow",
    selectbackground="#245c35",
    selectforeground=WHITE
)
ekran.pack(fill="both", expand=True)

alt = tk.Frame(terminal_frame, bg="#151515")
alt.pack(fill="x")

alt_durum = tk.Label(
    alt,
    text="",
    fg=GREEN,
    bg="#151515",
    font=("Consolas", 9)
)
alt_durum.pack(side="left", padx=12, pady=7)

alt_sag = tk.Label(
    alt,
    text="XSX_HACKER v1.0 • Güvenli Simülasyon",
    fg=GRAY,
    bg="#151515",
    font=("Consolas", 9)
)
alt_sag.pack(side="right", padx=12)

# ==========================================
# RENKLİ KARAKTER KARAKTER YAZDIRMA FONKSİYONU
# ==========================================

def satir_yaz(metin, renk=GREEN, hiz=15, tamam=None):
    ekran.config(state="normal")
    ekran.tag_config(renk, foreground=renk)

    def yaz(i=0):
        if i < len(metin):
            ekran.insert("end", metin[i], renk)
            ekran.see("end")
            root.after(hiz, lambda: yaz(i + 1))
        else:
            ekran.insert("end", "\n", renk)
            ekran.see("end")
            ekran.config(state="disabled")

            if tamam:
                tamam()

    yaz()

# ==========================================
# MESAJLAR VE SIMÜLASYON
# ==========================================

mesajlar = [
    ("MICROSOFT WINDOWS [SÜRÜM 10.0.22631]", WHITE),
    ("(C) MICROSOFT CORPORATION. TÜM HAKLAR SAKLIƒDIR.", WHITE),
    ("", WHITE),

    ("C:\\Users\\User> system_breach.exe", GREEN),
    ("[KERNEL] Sistem çekirdeği kontrol ediliyor...", GREEN),
    ("[SIMÜLASYON] Bilinmeyen oturum tespit edildi!", RED),
    ("[SIMÜLASYON] Şüpheli yazılım imzası bulundu!", RED),

    ("[SİSTEM] Güvenlik duvarı durumu kontrol ediliyor...", YELLOW),
    ("[UYARI] Bilinmeyen bağlantı kaydedildi!", RED),
    ("[SİSTEM] Ağ trafiği analizi yapılıyor...", YELLOW),

    ("[BELEŞ] Yetkisiz oturum başlatıldı!", RED),
    ("[SİSTEM] Bellek kayıtları inceleniyor...", GREEN),
    ("[SIMÜLASYON] Şüpheli dosya kaydedildi...", YELLOW),

    ("[GÖVENLİK] Dijital imza doğrulaması yapılıyor...", BLUE),
    ("[ANALİZ] Dosya kimliği: 0x" + str(random.randint(100000, 999999)), BLUE),
    ("[ANALİZ] Dijital imza doğrulaması yapılıyor...", BLUE),

    ("[SIMÜLASYON] Bilinmeyen dosya davranışı kaydedildi!", RED),
    ("[UYARI] Şüpheli bağlantı algılandı!", RED),
    ("[SİSTEM] Geçici dosyalar inceleniyor...", GREEN),

    ("[SİSTEM] Bağlantı kayıtları güncelleniyor...", GREEN),
    ("[UYARI] Risk seviyesi: YÜKSEK!", RED),
    ("[SİSTEM] Son kontrol geliştirilerek tamamlandı!", GREEN),

    ("[SİSTEM] Oturum kayıtları tamamlandı.", RED),
    ("[SİSTEM] Güvenlik raporu hazırlanıyor...", GREEN),
    ("[BİLDİRİM] Son rapor oluşturuldu.", YELLOW),
    ("[SİSTEM] Tamamlandı.", GREEN),
]

# ==========================================
# SON EKRAN UYARISI
# ==========================================

def windows_risk_uyarisi():
    global uyari_gosterildi
    if uyari_gosterildi:
        return
    uyari_gosterildi = True
    messagebox.showwarning(
        "SİSTEM BİLDİRİMİ",
        "BİLGİSAYARINIZ Şüpheli RİSK BİLDİRİMİ\n\n"
        "Sistem tarama sürecinde şüpheli bir yazılım bildirimi oluştulmuştur.\n\n"
        "Bildirimde belirtilen bağlantı:\n"
        "Windows_64.com.net\n\n"
        "Bilgisayarınızın tekrar tarayılması gerektiği bildiriliyor.\n\n"
        "Kalan süre: 1 SAAT",
        parent=root
    )

# ==========================================
# SON EKRAN FONKSİYONU
# ==========================================

def son_ekran():
    satir_yaz(
        "============================================",
        RED,
        tamam=lambda: satir_yaz(
            "TÜM İŞLEMLER TAMAMLANDI",
            GREEN,
            tamam=lambda: satir_yaz(
                "SON TEKLİF HAZIRLANDI.",
                YELLOW,
                tamam=lambda: satir_yaz(
                    "Artık BİMSİZSİN.",
                    RED,
                    tamam=windows_risk_uyarisi
                )
            )
        )
    )

# ==========================================
# MESAJLARI SIRAYLA ÇALIŞTIR
# ==========================================

def mesajlari_baslat():
    global mesaj_index, islem_bitti

    if mesaj_index < len(mesajlar):
        metin, renk = mesajlar[mesaj_index]
        mesaj_index += 1

        def sonraki():
            root.after(
                random.randint(350, 850),
                mesajlari_baslat
            )

        satir_yaz(
            metin,
            renk,
            hiz=random.randint(8, 17),
            tamam=sonraki
        )

    else:
        islem_bitti = True
        son_ekran()

# ==========================================
# BAŞLATMA FONKSİYONU
# ==========================================

def sistemi_baslat():
    global islem_basladi

    if islem_basladi:
        return

    islem_basladi = True

    acilis.pack_forget()
    terminal_frame.pack(fill="both", expand=True)

    root.title("XSX_HACKER:CMD - TERMINAL")

    ekran.focus_set()
    alt_durum.config(text="")

    mesajlari_baslat()

baslat_btn.config(command=sistemi_baslat)

# ==========================================
# YÜKLEME ANİMASYONU
# ==========================================

yukleme = 0

def yukleme_animasyonu():
    global yukleme

    if yukleme < 100:
        yukleme += random.randint(2, 5)
        yukleme = min(yukleme, 100)

        yuzde.config(text="%{}".format(yukleme))
        bar_canvas.coords(
            bar,
            0, 0,
            yukleme * 5,
            18
        )

        if yukleme < 30:
            durum.config(text="SİSTEM DOSYALARI KONTROL EDİLİYOR...")
        elif yukleme < 65:
            durum.config(text="TERMINAL HAZIRLANIYOR...")
        elif yukleme < 95:
            durum.config(text="BAŞLATMA BÜLEŞENLERİ YÖKLENİYOR...")
        else:
            durum.config(text="SİSTEM HAZIR!")

        root.after(
            random.randint(45, 100),
            yukleme_animasyonu
        )

    else:
        baslat_btn.config(state="normal")
        durum.config(text="BAŞLATMAK İÇİN HAZIR")

def logo_animasyonu():
    if not islem_basladi:
        renk = logo.cget("fg")
        logo.config(fg=GREEN if renk == RED else RED)
        root.after(550, logo_animasyonu)

# ==========================================
# ENTER VE KLAVYE KONTROLLERİ
# ==========================================

def final_ekran(event=None):
    if islem_bitti:
        root.destroy()

    return "break"

def terminal_korumasi(event):
    if event.keysym == "Return":
        return final_ekran(event)

    if event.keysym in ("BackSpace", "Delete", "Tab"):
        return "break"

    if event.state & 0x4:
        if event.keysym.lower() in ("a", "x", "v", "z", "y"):
            return "break"

    if event.char and event.char.isprintable():
        return "break"

def kapatma():
    if islem_bitti:
        root.destroy()
        return

    messagebox.showwarning(
        " ",
        "Bir İşlem Dolayısıyla Bunu Gerçekleştiremeyiz",
        parent=root
    )

def ctrl_c_kontrol(event=None):
    return "break"

# ==========================================
# KLAVYE BAŞLANTILARI
# ==========================================

ekran.bind("<KeyPress>", terminal_korumasi)

root.bind_all("<Return>", final_ekran)
root.bind_all("<Control-c>", ctrl_c_kontrol)
root.bind_all("<Control-C>", ctrl_c_kontrol)

root.protocol("WM_DELETE_WINDOW", kapatma)

# ==========================================
# BAŞLANGIÇ
# ==========================================

root.after(100, yukleme_animasyonu)
root.after(200, logo_animasyonu)

root.mainloop()