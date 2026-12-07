#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
XSX ASCII FIGHTER - 50 LEVEL ARENA
Eski usul bir DOS/komut pencesi fighters oyunu Python'da.
Klavye: A/D = hareket, W = zipla, F = yumruk, G = tekme, S = savunma, E = ozel saldiri
"""

import os
import sys
import time
import random
import msvcrt  # Windows için klavyeden giriş (non-blocking)

# Renk sabitleri (Windows konsol renk kodları)
RESET = 0
KIRMIZI = 12  # Red
YESIL = 10    # Green
YESIL_KOYU = 2
SARI = 14     # Yellow
BEYAZ = 15    # White
MOR = 5       # Magenta
CYAN = 11     # Cyan
MAVİ = 9      # Dark Blue
TURUNCU = 6   # Red-Brown
Siyah = 0     # Black

# Oyun ayarları
MAX_LEVEL = 50
BASE_ENEMY_HP = 100
BASE_PLAYER_HP = 120
ENERGY_PER_LEVEL = 5

# Oyun sınıfı
class XSXFighter:
    def __init__(self):
        self.level = 1
        self.wins = 0
        self.losses = 0
        self.difficulty = "NORMAL"  # KOLAY, NORMAL, ZOR
        self.show_effects = True
        self.player_x = 16
        self.enemy_x = 104
        self.player_hp = BASE_PLAYER_HP
        self.enemy_hp = 0
        self.energy = 65
        self.enemy_energy = 50
        self.combo = 0
        self.message = "50 LEVEL ARENA HAZIR! KALDIGINDAN DEVAM EDEBILIRSIN."
        self.jump_until = 0
        self.last_ai = 0
        self.guard_until = 0
        self.last_attack = 0
        self.effect_text = ""
        self.effect_until = 0
        self.last_frame_key = ""
        self.last_screen = ""
        self.screen = "MENU"
        self.p1_action = "NONE"
        self.p2_action = "NONE"
        self.p1_walk_step = 0
        self.p2_walk_step = 0
        
        # Kayit dosyasi yolu
        self.save_dir = os.path.join(os.environ.get("LOCALAPPDATA", "."), "XSX_ASCII_FIGHTER")
        if not os.path.exists(self.save_dir):
            os.makedirs(self.save_dir, exist_ok=True)
        self.save_path = os.path.join(self.save_dir, "CMD_KAYET")
        
        # Karakter spritleri (ASCII sanat)
        self.player_sprite = [
            "     ..::::..     ",
            "    ( .    . )    ",
            "     \\  --  /     ",
            "       .::.       ",
            "   ..::::::::..   ",
            "  .::::.|#|.::::. ",
            " .::::..|#|.::::. ",
            "   ..   |#|   ..  ",
            "        |#|       ",
            "       /   \\      ",
            "      /     \\     ",
            "     ..::::..     "
        ]
        
        self.enemy_sprite = [
            "    ..::::::..    ",
            "   .::::::::::.   ",
            "   ( # .  . # )   ",
            "    \\  .--.  /    ",
            "  ..::::::::::..  ",
            " .::::::|#|::::::.",
            " .:::::..|#|..:::::",
            " .::::..|#|..::::.",
            "   .::..|#|..::.  ",
            "      ..|#|..     ",
            "      /     \\     ",
            "     /       \\    "
        ]
        
        # Zorluk degistirme
        self.cycle_difficulty()
        
        # Kaydet/yukle
        self.load_game()
    
    def cycle_difficulty(self):
        """Zorlugu döngüye sok"""
        if self.difficulty == "KOLAY":
            self.difficulty = "NORMAL"
        elif self.difficulty == "NORMAL":
            self.difficulty = "ZOR"
        elif self.difficulty == "ZOR":
            self.difficulty = "KOLAY"
        # Kaydet
        self.save_game()
    
    def save_game(self):
        """Oyunu kaydet"""
        try:
            lines = [
                f"LEVEL={self.level}",
                f"WINS={self.wins}",
                f"LOSSES={self.losses}",
                f"DIFFICULTY={self.difficulty}",
                f"EFFECTS={'1' if self.show_effects else '0'}",
                f"HP1={self.player_hp}"
            ]
            with open(self.save_path, "w", encoding="utf-8") as f:
                f.write("\n".join(lines))
        except Exception as e:
            self.effect_text = f"Kaydetme hatasi: {e}"
            self.effect_until = time.time() + 2
    
    def load_game(self):
        """Oyunu yükle"""
        try:
            if not os.path.exists(self.save_path):
                return
            with open(self.save_path, "r", encoding="utf-8") as f:
                content = f.read()
            for line in content.split("\n"):
                if line.startswith("LEVEL="):
                    self.level = max(1, min(MAX_LEVEL, int(line.split("=")[1])))
                elif line.startswith("WINS="):
                    self.wins = max(0, int(line.split("=")[1]))
                elif line.startswith("LOSSES="):
                    self.losses = max(0, int(line.split("=")[1]))
                elif line.startswith("DIFFICULTY="):
                    self.difficulty = line.split("=")[1]
                elif line.startswith("EFFECTS="):
                    self.show_effects = line.split("=")[1] == "1"
                elif line.startswith("HP1="):
                    self.player_hp = max(0, min(BASE_PLAYER_HP, int(line.split("=")[1])))
        except Exception:
            pass  # Yeni oyun basliyor
    
    def get_offset(self):
        """Merse ekranı ortala"""
        try:
            width = os.get_terminal_size().columns
            height = os.get_terminal_size().rows
        except:
            width = 136
            height = 42
        offset_x = max(0, (width - 136) // 2)
        offset_y = max(0, (height - 42) // 2)
        return offset_x, offset_y
    
    def draw_text(self, local_x, local_y, text, color=7):
        """Metin ciz"""
        try:
            offset_x, offset_y = self.get_offset()
            abs_x = local_x + offset_x
            abs_y = local_y + offset_y
            
            if abs_x < 0 or abs_y < 0 or abs_y >= 42 or abs_x >= 136:
                return
            
            # Renk ayarla
            try:
                os.system(f"color {color}" if os.name == "nt" else "")
            except:
                pass
            
            # Cursor position
            print(f"\033[{abs_y+1};{abs_x+1}H{text}\033[0m", end="")
        except:
            pass
    
    def draw_bar(self, value, max_value=100, color=7):
        """Grafik bar ciz"""
        if max_value <= 0:
            max_value = 100
        ratio = max(0.0, min(1.0, value / max_value))
        full = int(round(ratio * 28))
        bar = "#" * full + "." * (28 - full)
        return bar
    
    def draw_fighter(self, x, y, flip, color, is_boss, is_jumping):
        """Fighter ciz"""
        sprite = self.enemy_sprite if flip else self.player_sprite
        start_y = max(8, y - len(sprite))
        draw_x = max(2, min(110, x))
        
        # Zipline indication
        if is_jumping:
            self.draw_text(draw_x, max(8, y - 1), "==========", 8)
        
        for i, line in enumerate(sprite):
            target_y = start_y + i
            if target_y >= 32:
                break
            # Satir kisaltma kontrolu
            self.draw_text(draw_x, target_y, line, color)
        
        # Action imleci
        mid_row = min(31, start_y + 5)
        low_row = min(31, start_y + 9)
        
        if not flip:
            if self.p1_action == "PUNCH":
                self.draw_text(draw_x, mid_row, "=====> (O)", SARI)
            elif self.p1_action == "KICK":
                self.draw_text(draw_x, low_row, "=====>/", KIRMIZI)
            elif self.p1_action == "SPECIAL":
                self.draw_text(draw_x, mid_row, ">>>====> ***", CYAN)
            if self.guard_until and time.time() * 1000 < self.guard_until:
                self.draw_text(draw_x, mid_row, "[|]", MAVİ)
                self.draw_text(draw_x, mid_row, "[|]", MAVİ)
                self.draw_text(draw_x, mid_row, "[|]", MAVİ)
        else:
            if self.p2_action == "PUNCH":
                self.draw_text(max(2, draw_x - 10), mid_row, "(O) <=====", SARI)
            elif self.p2_action == "KICK":
                self.draw_text(max(2, draw_x - 8), low_row, "\\<=====", MOR)
            elif self.p2_action == "SPECIAL":
                self.draw_text(max(2, draw_x - 13), mid_row, "*** <====<<<", MOR)
            if self.guard_until and time.time() * 1000 < self.guard_until:
                self.draw_text(max(2, draw_x - 4), mid_row, "[|]", MAVİ)
                self.draw_text(max(2, draw_x - 4), mid_row, "[|]", MAVİ)
                self.draw_text(max(2, draw_x - 4), min(31, mid_row + 1), "[|]", MAVİ)
    
    def draw_effect(self, text, color=SARI):
        """Etki metni ciz"""
        if not self.show_effects:
            return
        if self.effect_until and time.time() < self.effect_until and text:
            mid_x = max(6, min(108, (self.player_x + self.enemy_x) // 2 - 4))
            self.draw_text(mid_x, 12, text, color)
    
    def set_effect(self, text, color=SARI, duration=0.3):
        """Etki ayarla"""
        self.effect_text = text
        self.effect_color = color
        self.effect_until = time.time() + duration
    
    def player_action(self, key):
        """Oyuncu hareketi"""
        if self.screen != "GAME":
            return
        
        now = time.time() * 1000
        
        if key == ord('A') or key == ord('a'):  # Sol hareket
            self.player_x = max(3, self.player_x - 6)
            self.p1_walk_step = (self.p1_walk_step + 1) % 2
            self.message = "SOLA HAREKET!"
        
        elif key == ord('D') or key == ord('d'):  # Saga hareket
            self.player_x = min(108, self.player_x + 6)
            self.p1_walk_step = (self.p1_walk_step + 1) % 2
            self.message = "SAGA HAREKET!"
        
        elif key == ord('W') or key == ord('w'):  # Zipla
            self.jump_until = time.time() + 0.75
            self.message = "ZIPLAMA!"
            self.set_effect("^^ ZIPLA ^^", CYAN, 0.28)
        
        elif key == ord('F') or key == ord('f'):  # Yumruk
            if self.energy >= 10:
                self.energy = min(100, self.energy - 10)
                self.p1_action = "PUNCH"
                self.p1_action_until = now + 0.26
                distance = abs(self.enemy_x - self.player_x)
                if distance <= 28:
                    damage = random.randint(10, 19)
                    self.enemy_hp = max(0, self.enemy_hp - damage)
                    self.combo += 1
                    self.message = f"YUMRUK ISABET! HASAR: {damage}"
                    self.set_effect(f"* YUMRUK -{damage} *", YELLOW, 0.3)
                else:
                    self.combo = 0
                    self.message = "YUMRUK ISKALADI! YAKLAS!"
                    self.set_effect(". iska .", DARK_GRAY, 0.22)
                self.energy = min(100, self.energy + 8)
        
        elif key == ord('G') or key == ord('g'):  # Tekme
            if self.energy >= 15:
                self.energy = min(100, self.energy - 15)
                self.p1_action = "KICK"
                self.p1_action_until = now + 0.28
                distance = abs(self.enemy_x - self.player_x)
                if distance <= 34:
                    damage = random.randint(15, 26)
                    self.enemy_hp = max(0, self.enemy_hp - damage)
                    self.combo += 1
                    self.message = f"TEKME ISABET! HASAR: {damage}"
                    self.set_effect(f"** TEKME -{damage} **", RED, 0.32)
                else:
                    self.combo = 0
                    self.message = "TEKME ISKALADI!"
                    self.set_effect(". iska .", DARK_GRAY, 0.22)
                self.energy = min(100, self.energy + 10)
        
        elif key == ord('E') or key == ord('e'):  # Ozel saldiri
            if self.energy >= 25:
                self.energy -= 25
                self.p1_action = "SPECIAL"
                self.p1_action_until = now + 0.34
                distance = abs(self.enemy_x - self.player_x)
                if distance <= 52:
                    damage = 36
                    self.enemy_hp = max(0, self.enemy_hp - damage)
                    self.combo += 1
                    self.message = f"!!! OZEL SALDIRI ISABET! HASAR: {damage} !!!"
                    self.set_effect(f">>> OZEL -{damage} <<<", CYAN, 0.42)
                else:
                    self.combo = 0
                    self.message = "OZEL SALDIRI ISKALADI!"
                    self.set_effect("~ iska ~", DARK_GRAY, 0.26)
            else:
                self.message = "ENERJI YETERSIZ! (25 ENERJI GEREK)"
        
        elif key == 27:  # ESC - menuye don
            self.last_frame_key = ""
            self.last_screen = ""
            self.screen = "PAUSE"
        
        elif key == ord('Q') or key == ord('q'):  # Cikis ve kaydet
            self.save_game()
            self.last_frame_key = ""
            self.last_screen = ""
            self.screen = "MENU"
    
    def enemy_turn(self):
        """Dusman hamlesi"""
        if self.player_hp <= 0 or self.enemy_hp <= 0:
            return
        
        now = time.time() * 1000
        
        # AI gecikmesi
        ai_delay = 500
        if self.level % 5 == 0:  # Boss level
            ai_delay = 400
        if self.difficulty == "KOLAY":
            ai_delay = int(ai_delay * 1.2)
        elif self.difficulty == "ZOR":
            ai_delay = int(ai_delay * 0.85)
        
        if (now - self.last_ai) * 1000 < ai_delay:
            return
        self.last_ai = now
        
        # Dusman enerjisi yenile
        self.enemy_energy = min(100, self.enemy_energy + 2 + int(self.level / 3))
        
        distance = abs(self.enemy_x - self.player_x)
        step = min(10, 3 + int((self.level - 1) / 4))
        
        is_boss = self.level % 5 == 0
        
        if distance > 26:
            # Mesafe dusmanini hareket ettir
            if self.enemy_x > self.player_x:
                self.enemy_x = max(self.player_x + 14, self.enemy_x - step)
            else:
                self.enemy_x = min(self.player_x - 14, self.enemy_x + step)
            self.p2_walk_step = (self.p2_walk_step + 1) % 2
            self.message = f"{'BOSS YAKLASIYOR!' if is_boss else f'LVL {self.level}/50 RAKIP YAKLASIYOR!'}"
        
        else:
            # Yaklassi saldiri
            move = random.randint(1, 6)
            
            if move == 1:  # Yumruk
                self.p2_action = "PUNCH"
                base_dmg = 10
                self.message = f"{'BOSS YUMRUK ATTI!' if is_boss else 'RAKIP YUMRUK ATTI!'}"
                self.set_effect("! DARBE !", RED, 0.28)
            elif move == 2:  # Tekme
                self.p2_action = "KICK"
                base_dmg = 15
                self.message = f"{'BOSS TEKME ATTI!' if is_boss else 'RAKIP TEKME ATTI!'}"
                self.set_effect("!! TEKME !!", RED, 0.3)
            elif move >= 3 and self.enemy_energy >= 25:  # Ozel saldiri
                self.p2_action = "SPECIAL"
                self.enemy_energy -= 25
                base_dmg = 24
                self.message = f"{'BOSS ULTRA OZEL SALDIRI YAPTI!' if is_boss else 'RAKIP OZEL SALDIRI YAPTI!'}"
                self.set_effect("### BOSS NOVA ###", MAGENTA, 0.42)
            else:  # Yumruk (default)
                self.p2_action = "PUNCH"
                base_dmg = 7
                self.message = f"{'BOSS SALDIRDI!' if is_boss else 'RAKIP SALDIRDI!'}"
                self.set_effect("* VURUS *", YELLOW, 0.24)
            
            # Savunma kontrol
            if self.guard_until and time.time() * 1000 < self.guard_until:
                damage = max(1, int(base_dmg / 3))
                self.message += " SAVUNMA HASARI AZALTTI!"
                self.set_effect("[ BLOKLANDI ]", BLUE, 0.3)
            
            # Hasar uygula
            damage = max(1, int(base_dmg * (1.0 + (self.level - 1) * 0.08)))
            if self.level % 5 == 0:
                damage += 30
            self.player_hp = max(0, self.player_hp - damage)
    
    def reset_game(self, from_level1=False):
        """Oyunu sifirla"""
        if from_level1:
            self.level = 1
            self.player_hp = BASE_PLAYER_HP
            self.combo = 0
        else:
            self.level = max(1, min(MAX_LEVEL, self.level))
            if self.player_hp <= 0:
                self.player_hp = BASE_PLAYER_HP
            else:
                self.player_hp = min(BASE_PLAYER_HP, self.player_hp + 40)
        
        # Dusman ayarları
        max_enemy_hp = 100 + (self.level - 1) * 28
        if self.level % 5 == 0:
            max_enemy_hp = int(max_enemy_hp * 1.65)
        self.enemy_hp = max_enemy_hp
        
        self.player_x = 16
        self.enemy_x = 104
        self.energy = 65
        self.enemy_energy = 50 + min(55, self.level * 2)
        self.effect_text = ""
        self.effect_until = 0
        self.combo = 0
        
        if self.level == 1:
            self.message = "LEVEL 1/50 BASLADI! ESC: Ayarlar/Menu"
        else:
            self.message = f"LEVEL {self.level}/50 BASLADI! ESC: Ayarlar/Menu"
        
        # Kaydet
        self.save_game()
        
        # Sifirla
        self.jump_until = 0
        self.last_ai = time.time() * 1000
        self.guard_until = 0
        self.last_attack = 0
        self.last_frame_key = ""
        self.last_screen = ""
        self.screen = "GAME"
    
    def draw_scene_frame(self):
        """Tahmen ciz"""
        top_line = "+" + "=" * 132 "+"
        bot_line = "+" + "=" * 132 "+"
        self.draw_text(0, 0, top_line, CYAN)
        self.draw_text(0, 41, bot_line, CYAN)
        for row in range(1, 41):
            self.draw_text(0, row, "|", DARK_GRAY)
            self.draw_text(132, row, "|", DARK_GRAY)
    
    def draw_menu(self):
        """Ana menuye ciz"""
        os.system("cls" if os.name == "nt" else "clear")
        self.draw_scene_frame()
        
        self.draw_text(36, 4, "================================================================", GREEN)
        self.draw_text(46, 6, "XSX ASCII FIGHTER - 50 LEVEL GENIS ARENA", CYAN)
        self.draw_text(50, 8, "DOT & BOSS WARRIORS (CMD_KAYET)", YELLOW)
        self.draw_text(36, 10, "================================================================", GREEN)
        
        self.draw_text(46, 14, f"[ 1 ] KALDIGIM YERDEN DEVAM ET (LEVEL {self.level}/50)", GREEN)
        self.draw_text(46, 17, "[ 2 ] YENI OYUN BASLAT (LEVEL 1)", WHITE)
        self.draw_text(46, 20, "[ 3 ] AYARLAR VE KONTROLLER", CYAN)
        self.draw_text(46, 23, "[ 4 ] CIKIS", RED)
        
        self.draw_text(34, 28, "Kayit Dosyasi: CMD_KAYET (Otomatik kaydedilir, kaldigin levelden devam eder)", YELLOW)
        self.draw_text(34, 30, "Oyun Icinde ESC: Duraklat / Ayarlar / Ana Menu / Cikis", CYAN)
        self.draw_text(34, 32, "W: Zipla | A/D: Yurume | F: Yumruk | G: Tekme | S: Savun | E: Ozel", GRAY)
        self.draw_text(34, 35, f"Galibiyet: {self.wins}  |  Yeniligi: {self.losses}  |  Zorluk: {self.difficulty}  |  Hedef: 50 Level", GREEN)
    
    def draw_pause_settings(self, from_game=True):
        """Duraklatma/ayarlar menusu"""
        os.system("cls" if os.name == "nt" else "clear")
        self.draw_scene_frame()
        
        self.draw_text(36, 3, "================================================================", YELLOW)
        self.draw_text(52, 5, "OYUN DURAKLATILDI (ESC MENUSU)", CYAN)
        self.draw_text(36, 7, "================================================================", YELLOW)
        
        if from_game:
            self.draw_text(44, 11, "[ 1 ] OYUNA DEVAM ET (ESC / 1)", GREEN)
        else:
            self.draw_text(44, 11, "[ 1 ] ANA MENUYE DON (ESC / 1)", GREEN)
        
        self.draw_text(44, 14, f"[ 2 ] ZORLUK DEGISTIR (Su an: {self.difficulty})", YELLOW)
        effects_text = "ACIK" if self.show_effects else "KAPALI"
        self.draw_text(44, 17, f"[ 3 ] EFEKTLER (Su an: {effects_text})", CYAN)
        self.draw_text(44, 20, "[ 4 ] TAM EKRAN AC / KAPAT (ALT + ENTER)", WHITE)
        self.draw_text(44, 23, "[ 5 ] KAYDI SIMDI KAYDET (CMD_KAYET)", GREEN)
        
        if from_game:
            self.draw_text(44, 26, "[ 6 ] ANA MENUYE DON", YELLOW)
            self.draw_text(44, 29, "[ 7 ] OYUNDAN CIK", RED)
        else:
            self.draw_text(44, 26, "[ 6 ] OYUNDAN CIK", RED)
        
        self.draw_text(28, 33, "KONTROLLER: A/D Yurume | W Zipla | F Yumruk | G Tekme | S: Savun | E: Ozel | Sol Tik Saldir", GRAY)
        self.draw_text(28, 35, f"KAYIT YOLU: {self.save_path}", DARK_GRAY)
    
    def draw_game_static_ui(self):
        """Oyun UI - sabit elemeler"""
        os.system("cls" if os.name == "nt" else "clear")
        
        self.draw_scene_frame()
        
        is_boss = self.level % 5 == 0
        enemy_title = f"BOSS (LVL {self.level}/50)" if is_boss else f"RAKIP (LVL {self.level}/50)"
        enemy_color = MOR if is_boss else KIRMIZI
        banner = f"XSX ASCII FIGHTER - BOSS LEVEL {self.level} / 50" if is_boss else f"XSX ASCII FIGHTER - LEVEL {self.level} / 50"
        
        self.draw_text(4, 1, "=================================================================", GREEN)
        self.draw_text(46, 2, banner, enemy_color)
        self.draw_text(4, 3, "=================================================================", GREEN)
        self.draw_text(4, 5, f"PLAYER 1 (LVL {self.level}/50 | SKOR: {self.wins})", GREEN)
        self.draw_text(98, 5, enemy_title, enemy_color)
        self.draw_text(2, 10, "=" * 132, DARK_GRAY)
        self.draw_text(2, 32, "-" * 132, DARK_GRAY)
        
        # Kontroller
        self.draw_text(2, 37, "Genis Arena (136x42) | Kayit: CMD_KAYET | ESC: Ayarlar/Cikis | W: Zipla | A/D: Yurume | F/G/E: Vur | S: Savun", GRAY)
    
    def draw_game_ui(self):
        """Oyun duzen UI"""
        now = time.time() * 1000
        is_jumping = self.jump_until > now
        jump_flag = 1 if is_jumping else 0
        
        # Eylemleri güncelle
        act1 = self.p1_action if hasattr(self, 'p1_action_until') and now < self.p1_action_until else "NONE"
        act2 = self.p2_action if hasattr(self, 'p2_action_until') and now < self.p2_action_until else "NONE"
        guard_flag = 1 if (self.guard_until and now * 1000 < self.guard_until) else 0
        
        # Etki flag
        eff_flag = 0
        eff_txt = ""
        if self.show_effects and self.effect_until and now * 1000 < self.effect_until and self.effect_text:
            eff_flag = 1
            eff_txt = self.effect_text
        
        is_boss = self.level % 5 == 0
        enemy_color = MOR if is_boss else KIRMIZI
        
        # Frame key
        frame_key = f"{self.screen}|{self.level}|{self.player_x}|{self.enemy_x}|{self.p1_walk_step}|{self.p2_walk_step}|{jump_flag}|{act1}|{act2}|{guard_flag}|{eff_flag}|{eff_txt}|{self.player_hp}|{self.enemy_hp}|{self.energy}|{self.enemy_energy}|{self.combo}|{self.message}|{os.get_terminal_size().columns}|{os.get_terminal_size().rows}"
        
        if frame_key == self.last_frame_key:
            return
        self.last_frame_key = frame_key
        
        if self.last_screen != "GAME":
            self.draw_game_static_ui()
            self.last_screen = "GAME"
        
        # UI bilgileri
        self.draw_text(4, 6, f"CAN: {self.player_hp}/{max(1, BASE_PLAYER_HP)}".ljust(30), GREEN)
        self.draw_text(98, 6, f"CAN: {self.enemy_hp}".ljust(30), enemy_color)
        self.draw_text(4, 7, self.draw_bar(self.player_hp, max(1, BASE_PLAYER_HP)), GREEN)
        self.draw_text(98, 7, self.draw_bar(self.enemy_hp, 100), enemy_color)
        self.draw_text(4, 8, f"ENERJI: {self.energy} | KOMBO: {self.combo} | {self.difficulty}".ljust(36), CYAN)
        self.draw_text(98, 8, f"ENERJI: {self.enemy_energy}".ljust(30), CYAN)
        self.draw_text(4, 34, self.message.ljust(126), YELLOW)
        
        # Karakterleri ciz
        ground_y = 32
        
        # Fighter 1 (Player)
        sprite = self.player_sprite
        start_y = max(8, ground_y - len(sprite))
        draw_x = max(2, min(110, self.player_x))
        
        for i, line in enumerate(sprite):
            target_y = start_y + i
            if target_y >= 32:
                break
            self.draw_text(draw_x, target_y, line, GREEN)
        
        # Fighter 2 (Enemy)
        sprite = self.enemy_sprite
        start_y = max(8, ground_y - len(sprite))
        draw_x = max(2, min(110, self.enemy_x))
        
        # Flip for enemy
        for i, line in enumerate(sprite):
            target_y = start_y + i
            if target_y >= 32:
                break
            # Dusmani ters cevir
            reversed_line = line[::-1]
            self.draw_text(draw_x + 110 - len(reversed_line), target_y, reversed_line, enemy_color if not is_boss else MOR)
        
        # Efectler
        if eff_txt:
            mid_x = max(6, min(108, (self.player_x + self.enemy_x) // 2 - 4))
            self.draw_text(mid_x, 12, eff_txt, self.effect_color if hasattr(self, 'effect_color') else YELLOW)
    
    def game_loop(self):
        """Ana oyun döngüsü"""
        # Input handling
        if msvcrt.kbhit():
            key = msvcrt.getch()
            if key == b'\xe0':  # Extended key (oklar)
                key = msvcrt.getch()
            else:
                key = key[0]
            self.player_action(key)
        
        # Dusman hareketi
        self.enemy_turn()
        
        # Level bitimi kontrol
        if self.enemy_hp <= 0:
            self.wins += 1
            if self.level < MAX_LEVEL:
                self.level += 1
            self.save_game()
            self.last_frame_key = ""
            self.last_screen = ""
            self.message = f"KAZANDIN! KAYIT GUNCELLENDI -> LEVEL {self.level}/50"
            self.screen = "RESULT"
        
        elif self.player_hp <= 0:
            self.losses += 1
            self.save_game()
            self.last_frame_key = ""
            self.last_screen = ""
            self.message = f"LEVEL {self.level}/50'DE YENILDIN! KALDIGINDAN DEVAM ET!"
            self.screen = "RESULT"
        
        # Game UI
        self.draw_game_ui()
        
        # Sonuc ekrani
        if self.screen == "RESULT":
            os.system("cls" if os.name == "nt" else "clear")
            self.draw_scene_frame()
            self.draw_text(54, 8, "MAC SONUCU (CMD_KAYET)", YELLOW)
            self.draw_text(38, 12, self.message, CYAN)
            
            if self.enemy_hp <= 0:
                self.draw_text(38, 17, f"1 - SONRAKI MACA GEC (LEVEL {self.level}/50)", GREEN)
            else:
                self.draw_text(38, 17, f"1 - KALDIGIM LEVELDEN TEKRAR DENE (LEVEL {self.level}/50)", GREEN)
            
            self.draw_text(38, 20, "2 - ANA MENU", WHITE)
            self.draw_text(38, 23, "3 - KAYDET VE CIKIS", RED)
            self.draw_text(38, 27, "FAREYLE SEC VEYA KLAVYE 1 / 2 / 3 TUSUNA BAS", YELLOW)
            
            # Input
            if msvcrt.kbhit():
                key = msvcrt.getch()
                if key == b'1' or key == b'\x31':
                    self.reset_game(False)
                    self.screen = "GAME"
                elif key == b'2' or key == b'\x32':
                    self.reset_game(True)
                    self.screen = "GAME"
                elif key == b'3' or key == b'\x33':
                    self.screen = "MENU"
        
        # Kucak bekle
        time.sleep(0.035)
    
    def run(self):
        """Ana loop"""
        try:
            os.system("title XSX ASCII FIGHTER - 50 LEVEL ARENA")
            os.system("mode con: cols=136 lines=42" if os.name == "nt" else "")
            os.system("color 2F" if os.name == "nt" else "")
            os.system("cls")
            
            # Terminal ayarlar
            try:
                import ctypes
                ctypes.windll.kernel32.SetConsoleTitleW("XSX ASCII FIGHTER - 50 LEVEL ARENA")
            except:
                pass
            
            # Cursor gizle
            try:
                import sys
                import termios
                import select
                fd = sys.stdin.fileno()
                old = termios.tcgetattr(fd)
                new = termios.tcgetattr(fd)
                new[3] &= ~termios.ECHO
                new[6][termios.VMIN] = 0
                new[6][termios.VTIME] = 1
                termios.tcsetattr(fd, termios.TCSANOW, new)
            except:
                try:
                    import msvcrt
                    msvcrt.putwch(None)
                except:
                    pass
            
            [Console].CursorVisible = False  # try/except protection
            
        except:
            pass
        
        self.screen = "MENU"
        
        try:
            while True:
                if self.screen == "MENU":
                    self.draw_menu()
                    if msvcrt.kbhit():
                        key = msvcrt.getch()
                        if key == b'1' or key == b'\x31':
                            self.reset_game(False)
                            self.screen = "GAME"
                        elif key == b'2' or key == b'\x32':
                            self.reset_game(True)
                            self.screen = "GAME"
                        elif key == b'3' or key == b'\x33':
                            self.show_effects = not self.show_effects
                            self.save_game()
                        elif key == b'4' or key == b'\x34':
                            break  # Cikis
                
                elif self.screen == "PAUSE":
                    self.draw_pause_settings(from_game=True)
                    if msvcrt.kbhit():
                        key = msvcrt.getch()
                        k = key[0] if hasattr(key, '__getitem__') else key
                        if k == 27:  # ESC
                            self.last_frame_key = ""
                            self.last_screen = ""
                            self.screen = "GAME"
                        elif k == 49 or k == 0x31:  # 1
                            self.last_frame_key = ""
                            self.last_screen = ""
                            self.screen = "GAME"
                        elif k == 50 or k == 0x32:  # 2
                            self.cycle_difficulty()
                        elif k == 51 or k == 0x33:  # 3
                            self.show_effects = not self.show_effects
                            self.save_game()
                
                elif self.screen == "GAME":
                    self.game_loop()
                
                else:
                    break
        except KeyboardInterrupt:
            pass
        finally:
            # Temizlik
            try:
                import termios
                fd = sys.stdin.fileno()
                termios.tcsetattr(fd, termios.TCSADRAIN, old)
            except:
                pass
            try:
                os.system("color 0F" if os.name == "nt" else "")
                os.system("cls")
            except:
                pass
            print("\nXSX ASCII FIGHTER KAPATILDI. KAYIT: {}".format(self.save_path))
            sys.stdout.write("\033[?25h")  # Cursor göster


# Renk sabitleri ekstra
DARK_GRAY = 8

if __name__ == "__main__":
    game = XSXFighter()
    game.run()