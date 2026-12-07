#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""XSX ASCII FIGHTER - 50 LEVEL ARENA
Python .pyw versi - komut penceresi yok, sadece oyun penceresi
Dosyaya çift tıkla çalışır: indir/CMD_Fighter.pyw
"""

import os
import sys
import random
import time
import msvcrt

# Oyun ayarları
MAX_LEVEL = 50
BASE_PLAYER_HP = 120
BASE_ENEMY_HP = 100
INITIAL_ENERGY = 65
DIFFICULTY_NORMAL = "NORMAL"
DIFFICULTY_EASY = "KOLAY"
DIFFICULTY_HARD = "ZOR"

# Renk kodları (Windows konsol)
RESET = 0
KIRMIZI = 12   # Red
YESIL = 10     # Green
SARI = 14      # Yellow
BEYAZ = 15     # White
MAVİ = 9       # Dark Blue
MOR = 5        # Magenta
TURUNCU = 6

# Global game state
game_state = {
    'level': 1,
    'wins': 0,
    'losses': 0,
    'difficulty': DIFFICULTY_NORMAL,
    'show_effects': True,
    'player_x': 16,
    'enemy_x': 104,
    'player_hp': BASE_PLAYER_HP,
    'enemy_hp': 0,
    'energy': INITIAL_ENERGY,
    'enemy_energy': 50,
    'combo': 0,
    'message': "50 LEVEL ARENA HAZIR! KALDIGINDAN DEVAM EDEBILIRSIN.",
    'jump_until': 0,
    'last_ai': 0,
    'guard_until': 0,
    'last_attack': 0,
    'effect_text': "",
    'effect_until': 0,
    'screen': 'MENU',
    'p1_action': 'NONE',
    'p2_action': 'NONE',
    'p1_walk_step': 0,
    'p2_walk_step': 0,
    'save_path': os.path.join(os.environ.get('LOCALAPPDATA', '.'), 'XSX_ASCII_FIGHTER', 'CMD_KAYET')
}

# Kaydet/Yükle fonksiyonları
def save_game():
    try:
        os.makedirs(os.path.dirname(game_state['save_path']), exist_ok=True)
        lines = [
            f"LEVEL={game_state['level']}",
            f"WINS={game_state['wins']}",
            f"LOSSES={game_state['losses']}",
            f"DIFFICULTY={game_state['difficulty']}",
            f"EFFECTS={'1' if game_state['show_effects'] else '0'}",
            f"HP1={game_state['player_hp']}"
        ]
        with open(game_state['save_path'], 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines))
    except Exception as e:
        game_state['effect_text'] = f"Kaydetme hatası: {e}"
        game_state['effect_until'] = time.time() + 2

def load_game():
    try:
        if not os.path.exists(game_state['save_path']):
            return
        with open(game_state['save_path'], 'r', encoding='utf-8') as f:
            content = f.read()
        for line in content.split('\n'):
            if line.startswith('LEVEL='):
                game_state['level'] = max(1, min(MAX_LEVEL, int(line.split('=')[1])))
            elif line.startswith('WINS='):
                game_state['wins'] = max(0, int(line.split('=')[1]))
            elif line.startswith('LOSSES='):
                game_state['losses'] = max(0, int(line.split('=')[1]))
            elif line.startswith('DIFFICULTY='):
                game_state['difficulty'] = line.split('=')[1]
            elif line.startswith('EFFECTS='):
                game_state['show_effects'] = line.split('=')[1] == '1'
            elif line.startswith('HP1='):
                game_state['player_hp'] = max(0, min(BASE_PLAYER_HP, int(line.split('=')[1])))
    except Exception:
        pass  # Yeni oyun başlıyor

# Zorluk döngüsü
def cycle_difficulty():
    if game_state['difficulty'] == DIFFICULTY_EASY:
        game_state['difficulty'] = DIFFICULTY_NORMAL
    elif game_state['difficulty'] == DIFFICULTY_NORMAL:
        game_state['difficulty'] = DIFFICULTY_HARD
    elif game_state['difficulty'] == DIFFICULTY_HARD:
        game_state['difficulty'] = DIFFICULTY_EASY
    save_game()

# Metni ekrana yazdır
def draw_text(local_x, local_y, text, color=7):
    try:
        offset_x, offset_y = get_offset()
        abs_x = local_x + offset_x
        abs_y = local_y + offset_y
        
        if abs_x < 0 or abs_y < 0 or abs_y >= 42 or abs_x >= 136:
            return
        
        # Renk ayarla (Windows)
        if os.name == 'nt':
            try:
                os.system(f"color {color}" if not os.environ.get('TERM'))
            except:
                pass
        
        # Escape sequence for cursor position
        print(f"\033[{abs_y+1};{abs_x+1}H{text}\033[0m", end="")
    except:
        pass

# Merse ekranı ortala
def get_offset():
    try:
        columns = os.get_terminal_size().columns
        rows = os.get_terminal_size().rows
    except:
        columns = 136
        rows = 42
    offset_x = max(0, (columns - 136) // 2)
    offset_y = max(0, (rows - 42) // 2)
    return offset_x, offset_y

# Bar çiz
def draw_bar(value, max_value=100):
    if max_value <= 0:
        max_value = 100
    ratio = max(0.0, min(1.0, value / max_value))
    full = int(round(ratio * 28))
    return "#" * full + "." * (28 - full)

# Fighter çiz (basit ASCII)
def draw_fighter(x, y, flip, is_boss, is_jumping):
    sprite = None
    if is_boss:
        sprite = [
            "    ..::::::..    ",
            "   .::::::::::.   ",
            "   ( # .  . # )   ",
            "    \\  .--.  /    ",
            "  ..::::::::::..  ",
            " .::::::|#|::::::.",
            ".:::::..|#|..:::::",
            " .::::..|#|..::::.",
            "   .::..|#|..::.  ",
            "      ..|#|..     ",
            "      /     \\     ",
            "     /       \\    "
        ]
    else:
        sprite = [
            "     ..::::..     ",
            "    ( .    . )    ",
            "     \\  --  /     ",
            "       .::.       ",
            "   ..::::::::..   ",
            "  .::::.|#|.::::. ",
            ".::::..|#|.::::. ",
            "   ..   |#|   ..  ",
            "        |#|       ",
            "       /   \\      ",
            "      /     \\     ",
            "     ..::::..     "
        ]
    
    start_y = max(8, y - len(sprite))
    draw_x = max(2, min(110, x))
    
    if is_jumping:
        draw_text(draw_x, max(8, y - 1), "==========", 8)
    
    for i, line in enumerate(sprite):
        target_y = start_y + i
        if target_y >= 32:
            break
        draw_text(draw_x, target_y, line, MOR if is_boss else KIRMIZI)
    
    # Action imleci
    mid_row = min(31, start_y + 5)
    low_row = min(31, start_y + 9)
    
    if not flip:
        if game_state['p1_action'] == 'PUNCH':
            draw_text(draw_x + 2, mid_row, "=====> (O)", SARI)
        elif game_state['p1_action'] == 'KICK':
            draw_text(draw_x + 2, low_row, "=====>/", KIRMIZI)
        elif game_state['p1_action'] == 'SPECIAL':
            draw_text(draw_x + 2, mid_row, ">>>====> ***", MAVİ)
        if game_state['guard_until'] and time.time() * 1000 < game_state['guard_until']:
            draw_text(draw_x + 2, mid_row, "[|]", MAVİ)
            draw_text(draw_x + 2, mid_row, "[|]", MAVİ)
            draw_text(draw_x + 2, mid_row, "[|]", MAVİ)
    else:
        if game_state['p2_action'] == 'PUNCH':
            draw_text(max(2, draw_x - 10), mid_row, "(O) <=====", SARI)
        elif game_state['p2_action'] == 'KICK':
            draw_text(max(2, draw_x - 8), low_row, "\\<=====", MOR)
        elif game_state['p2_action'] == 'SPECIAL':
            draw_text(max(2, draw_x - 13), mid_row, "*** <====<<<", MOR)
        if game_state['guard_until'] and time.time() * 1000 < game_state['guard_until']:
            draw_text(max(2, draw_x - 4), mid_row, "[|]", MAVİ)
            draw_text(max(2, draw_x - 4), mid_row, "[|]", MAVİ)
            draw_text(max(2, draw_x - 4), min(31, mid_row + 1), "[|]", MAVİ)

# Etki efekti
def draw_effect(text, color=SARI):
    if not game_state['show_effects']:
        return
    if game_state['effect_until'] and time.time() < game_state['effect_until'] and text:
        mid_x = max(6, min(108, (game_state['player_x'] + game_state['enemy_x']) // 2 - 4))
        draw_text(mid_x, 12, text, color)

# Etki ayarla
def set_effect(text, color=SARI, duration=0.3):
    game_state['effect_text'] = text
    game_state['effect_color'] = color
    game_state['effect_until'] = time.time() + duration

# Oyuncu hareketi
def player_action(key):
    if game_state['screen'] != 'GAME':
        return
    
    now = time.time() * 1000
    
    if ord('A') == key or ord('a') == key:  # Sol
        game_state['player_x'] = max(3, game_state['player_x'] - 6)
        game_state['p1_walk_step'] = (game_state['p1_walk_step'] + 1) % 2
        game_state['message'] = "SOLA HAREKET!"
    
    elif ord('D') == key or ord('d') == key:  # Sağa
        game_state['player_x'] = min(108, game_state['player_x'] + 6)
        game_state['p1_walk_step'] = (game_state['p1_walk_step'] + 1) % 2
        game_state['message'] = "SAGA HAREKET!"
    
    elif ord('W') == key or ord('w') == key:  # Zipla
        game_state['jump_until'] = time.time() + 0.75
        game_state['message'] = "ZIPLAMA!"
        set_effect("^^ ZIPLA ^^", MAVİ, 0.28)
    
    elif ord('F') == key or ord('f') == key:  # Yumruk
        if game_state['energy'] >= 10:
            game_state['energy'] = min(100, game_state['energy'] - 10)
            game_state['p1_action'] = 'PUNCH'
            game_state['p1_action_until'] = now + 260
            distance = abs(game_state['enemy_x'] - game_state['player_x'])
            if distance <= 28:
                damage = random.randint(10, 19)
                game_state['enemy_hp'] = max(0, game_state['enemy_hp'] - damage)
                game_state['combo'] += 1
                game_state['message'] = f"YUMRUK ISABET! HASAR: {damage}"
                set_effect(f"* YUMRUK -{damage} *", SARI, 0.3)
            else:
                game_state['combo'] = 0
                game_state['message'] = "YUMRUK ISKALADI! YAKLAS!"
                set_effect(". iska .", 8, 0.22)
            game_state['energy'] = min(100, game_state['energy'] + 8)
    
    elif ord('G') == key or ord('g') == key:  # Tekme
        if game_state['energy'] >= 15:
            game_state['energy'] = min(100, game_state['energy'] - 15)
            game_state['p1_action'] = 'KICK'
            game_state['p1_action_until'] = now + 280
            distance = abs(game_state['enemy_x'] - game_state['player_x'])
            if distance <= 34:
                damage = random.randint(15, 26)
                game_state['enemy_hp'] = max(0, game_state['enemy_hp'] - damage)
                game_state['combo'] += 1
                game_state['message'] = f"TEKME ISABET! HASAR: {damage}"
                set_effect(f"** TEKME -{damage} **", KIRMIZI, 0.32)
            else:
                game_state['combo'] = 0
                game_state['message'] = "TEKME ISKALADI!"
                set_effect(". iska .", 8, 0.22)
            game_state['energy'] = min(100, game_state['energy'] + 10)
    
    elif ord('E') == key or ord('e') == key:  # Ozel saldiri
        if game_state['energy'] >= 25:
            game_state['energy'] -= 25
            game_state['p1_action'] = 'SPECIAL'
            game_state['p1_action_until'] = now + 340
            distance = abs(game_state['enemy_x'] - game_state['player_x'])
            if distance <= 52:
                damage = 36
                game_state['enemy_hp'] = max(0, game_state['enemy_hp'] - damage)
                game_state['combo'] += 1
                game_state['message'] = f"!!! OZEL SALDIRI ISABET! HASAR: {damage} !!!"
                set_effect(f">>> OZEL -{damage} <<<", MAVİ, 0.42)
            else:
                game_state['combo'] = 0
                game_state['message'] = "OZEL SALDIRI ISKALADI!"
                set_effect("~ iska ~", 8, 0.26)
        else:
            game_state['message'] = "ENERJI YETERSIZ! (25 ENERJI GEREK)"
    
    elif 27 == key:  # ESC - menuye don
        game_state['last_frame_key'] = ""
        game_state['last_screen'] = ""
        game_state['screen'] = 'PAUSE'
    
    elif ord('Q') == key or ord('q') == key:  # Cikis ve kaydet
        save_game()
        game_state['last_frame_key'] = ""
        game_state['last_screen'] = ""
        game_state['screen'] = 'MENU'

# Düşman turns
def enemy_turn():
    if game_state['player_hp'] <= 0 or game_state['enemy_hp'] <= 0:
        return
    
    now = time.time() * 1000
    
    # AI gecikmesi
    ai_delay = 500
    if game_state['level'] % 5 == 0:  # Boss level
        ai_delay = 400
    if game_state['difficulty'] == DIFFICULTY_EASY:
        ai_delay = int(ai_delay * 1.2)
    elif game_state['difficulty'] == DIFFICULTY_HARD:
        ai_delay = int(ai_delay * 0.85)
    
    if (now - game_state['last_ai']) * 1000 < ai_delay:
        return
    game_state['last_ai'] = now
    
    # Düşman enerjiyi yenile
    game_state['enemy_energy'] = min(100, game_state['enemy_energy'] + 2 + int(game_state['level'] / 3))
    
    distance = abs(game_state['enemy_x'] - game_state['player_x'])
    is_boss = game_state['level'] % 5 == 0
    
    if distance > 26:
        # Mesafe kapa
        if game_state['enemy_x'] > game_state['player_x']:
            game_state['enemy_x'] = max(game_state['player_x'] + 14, game_state['enemy_x'] - 5)
        else:
            game_state['enemy_x'] = min(game_state['player_x'] - 14, game_state['enemy_x'] + 5)
        game_state['message'] = f"{'BOSS YAKLASIYOR!' if is_boss else f'LVL {game_state['level']}/50 RAKIP YAKLASIYOR!'}"
    
    else:
        # Yakinsa saldırı
        move = random.randint(1, 6)
        
        if move == 1:  # Yumruk
            game_state['p2_action'] = 'PUNCH'
            base_dmg = 10
            game_state['message'] = f"{'BOSS YUMRUK ATTI!' if is_boss else 'RAKIP YUMRUK ATTI!'}"
            set_effect("! DARBE !", KIRMIZI, 0.28)
        elif move == 2:  # Tekme
            game_state['p2_action'] = 'KICK'
            base_dmg = 15
            game_state['message'] = f"{'BOSS TEKME ATTI!' if is_boss else 'RAKIP TEKME ATTI!'}"
            set_effect("!! TEKME !!", KIRMIZI, 0.3)
        elif move >= 3 and game_state['enemy_energy'] >= 25:  # Ozel saldiri
            game_state['p2_action'] = 'SPECIAL'
            game_state['enemy_energy'] -= 25
            base_dmg = 24
            game_state['message'] = f"{'BOSS ULTRA OZEL SALDIRI YAPTI!' if is_boss else 'RAKIP OZEL SALDIRI YAPTI!'}"
            set_effect("### BOSS NOVA ###", MOR, 0.42)
        else:  # Yumruk (varsayılan)
            game_state['p2_action'] = 'PUNCH'
            base_dmg = 7
            game_state['message'] = f"{'BOSS SALDIRDI!' if is_boss else 'RAKIP SALDIRDI!'}"
            set_effect("* VURUS *", SARI, 0.24)
        
        # Savunma kontrol
        if game_state['guard_until'] and time.time() * 1000 < game_state['guard_until']:
            damage = max(1, int(base_dmg / 3))
            game_state['message'] += " SAVUNMA HASARI AZALTTI!"
            set_effect("[ BLOKLANDI ]", MAVİ, 0.3)
        
        # Hasar uygula
        damage = max(1, int(base_dmg * (1.0 + (game_state['level'] - 1) * 0.08)))
        if game_state['level'] % 5 == 0:
            damage += 30
        game_state['player_hp'] = max(0, game_state['player_hp'] - damage)

# Oyun sifirla
def reset_game(from_level1=False):
    if from_level1:
        game_state['level'] = 1
        game_state['player_hp'] = BASE_PLAYER_HP
        game_state['combo'] = 0
    else:
        game_state['level'] = max(1, min(MAX_LEVEL, game_state['level']))
        if game_state['player_hp'] <= 0:
            game_state['player_hp'] = BASE_PLAYER_HP
        else:
            game_state['player_hp'] = min(BASE_PLAYER_HP, game_state['player_hp'] + 40)
    
    # Dusman ayarları
    max_enemy_hp = 100 + (game_state['level'] - 1) * 28
    if game_state['level'] % 5 == 0:
        max_enemy_hp = int(max_enemy_hp * 1.65)
    game_state['enemy_hp'] = max_enemy_hp
    
    game_state['player_x'] = 16
    game_state['enemy_x'] = 104
    game_state['energy'] = INITIAL_ENERGY
    game_state['enemy_energy'] = 50 + min(55, game_state['level'] * 2)
    game_state['effect_text'] = ""
    game_state['effect_until'] = 0
    game_state['combo'] = 0
    
    if game_state['level'] == 1:
        game_state['message'] = "LEVEL 1/50 BASLADI! ESC: Ayarlar/Menu"
    else:
        game_state['message'] = f"LEVEL {game_state['level']}/50 BASLADI! ESC: Ayarlar/Menu"
    
    # Kaydet
    save_game()
    
    # Sifirla
    game_state['jump_until'] = 0
    game_state['last_ai'] = time.time() * 1000
    game_state['guard_until'] = 0
    game_state['last_attack'] = 0
    game_state['last_frame_key'] = ""
    game_state['last_screen'] = ""
    game_state['screen'] = 'GAME'

# Sahne çerçevesi
def draw_scene_frame():
    top_line = "+" + "=" * 132 + "+"
    bot_line = "+" + "=" * 132 + "+"
    draw_text(0, 0, top_line, MAVİ)
    draw_text(0, 41, bot_line, MAVİ)
    for row in range(1, 41):
        draw_text(0, row, "|", 8)
        draw_text(132, row, "|", 8)

# Menuye çiz
def draw_menu():
    os.system('cls' if os.name == 'nt' else 'clear')
    draw_scene_frame()
    
    draw_text(36, 4, "================================================================", YESIL)
    draw_text(46, 6, "XSX ASCII FIGHTER - 50 LEVEL GENIS ARENA", CYAN)
    draw_text(50, 8, "DOT & BOSS WARRIORS (CMD_KAYET)", SARI)
    draw_text(36, 10, "================================================================", YESIL)
    
    draw_text(46, 14, f"[ 1 ] KALDIGIM YERDEN DEVAM ET (LEVEL {game_state['level']}/50)", YESIL)
    draw_text(46, 17, "[ 2 ] YENI OYUN BASLAT (LEVEL 1)", BEYAZ)
    draw_text(46, 20, "[ 3 ] AYARLAR VE KONTROLLER", CYAN)
    draw_text(46, 23, "[ 4 ] CIKIS", KIRMIZI)
    
    draw_text(34, 28, "Kayit Dosyasi: CMD_KAYET (Otomatik kaydedilir, kaldigin levelden devam eder)", SARI)
    draw_text(34, 30, "Oyun Icinde ESC: Duraklat / Ayarlar / Ana Menu / Cikis", CYAN)
    draw_text(34, 32, "W: Zipla | A/D: Yurume | F: Yumruk | G: Tekme | S: Savun | E: Ozel", SARI)
    draw_text(34, 35, f"Galibiyet: {game_state['wins']}  |  Yeniligi: {game_state['losses']}  |  Zorluk: {game_state['difficulty']}  |  Hedef: 50 Level", YESIL)

# Ana loop
def main():
    # Terminal ayarlari
    try:
        os.system('title XSX ASCII FIGHTER - 50 LEVEL ARENA' if os.name == 'nt' else '')
        os.system('mode con: cols=136 lines=42' if os.name == 'nt' else '')
        os.system('color 0F' if os.name == 'nt' else '')
    except:
        pass
    
    # Cursor gizle
    try:
        import ctypes
        ctypes.windll.user32.ShowCursor(False)
    except:
        pass
    
    game_state['screen'] = 'MENU'
    
    try:
        while True:
            if game_state['screen'] == 'MENU':
                draw_menu()
                if msvcrt.kbhit():
                    key = msvcrt.getch()
                    k = key[0] if hasattr(key, '__getitem__') else key
                    if k == 49 or k == ord('1'):  # 1
                        reset_game(False)
                        game_state['screen'] = 'GAME'
                    elif k == 50 or k == ord('2'):  # 2
                        reset_game(True)
                        game_state['screen'] = 'GAME'
                    elif k == 51 or k == ord('3'):  # 3
                        cycle_difficulty()
                    elif k == 52 or k == ord('4'):  # 4
                        break  # Cikis
            
            elif game_state['screen'] == 'PAUSE':
                os.system('cls' if os.name == 'nt' else 'clear')
                draw_scene_frame()
                draw_text(36, 3, "================================================================", SARI)
                draw_text(52, 5, "OYUN DURAKLATILDI (ESC MENUSU)", CYAN)
                draw_text(36, 7, "================================================================", SARI)
                draw_text(44, 11, "[ 1 ] OYUNA DEVAM ET (ESC / 1)", YESIL)
                draw_text(44, 14, f"[ 2 ] ZORLUK DEGISTIR (Su an: {game_state['difficulty']})", SARI)
                effects_text = "ACIK" if game_state['show_effects'] else "KAPALI"
                draw_text(44, 17, f"[ 3 ] EFEKTLER (Su an: {effects_text})", MAVİ)
                draw_text(44, 20, "[ 4 ] TAM EKRAN AC / KAPAT (ALT + ENTER)", BEYAZ)
                draw_text(44, 23, "[ 5 ] KAYDI SIMDI KAYDET (CMD_KAYET)", YESIL)
                
                if game_state['screen'] == 'PAUSE':  # Kontrol dogrulama
                    draw_text(44, 26, "[ 6 ] ANA MENUYE DON", SARI)
                    draw_text(44, 29, "[ 7 ] OYUNDAN CIK", KIRMIZI)
                
                draw_text(28, 33, "KONTROLLER: A/D Yurume | W Zipla | F Yumruk | G Tekme | S: Savun | E: Ozel | Sol Tik Saldir", 8)
                draw_text(28, 35, f"KAYIT YOLU: {game_state['save_path']}", 8)
                
                if msvcrt.kbhit():
                    key = msvcrt.getch()
                    k = key[0] if hasattr(key, '__getitem__') else key
                    if k == 27:  # ESC
                        game_state['last_frame_key'] = ""
                        game_state['last_screen'] = ""
                        game_state['screen'] = 'GAME'
                    elif k == 49 or k == ord('1'):  # 1
                        game_state['last_frame_key'] = ""
                        game_state['last_screen'] = ""
                        game_state['screen'] = 'GAME'
                    elif k == 50 or k == ord('2'):  # 2
                        cycle_difficulty()
                    elif k == 51 or k == ord('3'):  # 3
                        game_state['show_effects'] = not game_state['show_effects']
                        save_game()
            
            elif game_state['screen'] == 'GAME':
                # Input handling
                if msvcrt.kbhit():
                    key = msvcrt.getch()
                    if hasattr(key, '__getitem__'):
                        k = key[0]
                    else:
                        k = key
                    player_action(k)
                
                # Düşman hareketi
                enemy_turn()
                
                # Level bitimi kontrol
                if game_state['enemy_hp'] <= 0:
                    game_state['wins'] += 1
                    if game_state['level'] < MAX_LEVEL:
                        game_state['level'] += 1
                    save_game()
                    game_state['last_frame_key'] = ""
                    game_state['last_screen'] = ""
                    game_state['message'] = f"KAZANDIN! KAYIT GUNCELLENDI -> LEVEL {game_state['level']}/50"
                    game_state['screen'] = 'RESULT'
                
                elif game_state['player_hp'] <= 0:
                    game_state['losses'] += 1
                    save_game()
                    game_state['last_frame_key'] = ""
                    game_state['last_screen'] = ""
                    game_state['message'] = f"LEVEL {game_state['level']}/50'DE YENILDIN! KALDIGINDAN DEVAM ET!"
                    game_state['screen'] = 'RESULT'
                
                # Game UI
                draw_game_ui()
                
                # Sonuc ekrani
                if game_state['screen'] == 'RESULT':
                    os.system('cls' if os.name == 'nt' else 'clear')
                    draw_scene_frame()
                    draw_text(54, 8, "MAC SONUCU (CMD_KAYET)", SARI)
                    draw_text(38, 12, game_state['message'], MAVİ)
                    
                    if game_state['enemy_hp'] <= 0:
                        draw_text(38, 17, f"1 - SONRAKI MACA GEC (LEVEL {game_state['level']}/50)", YESIL)
                    else:
                        draw_text(38, 17, f"1 - KALDIGIM LEVELDEN TEKRAR DENE (LEVEL {game_state['level']}/50)", YESIL)
                    
                    draw_text(38, 20, "2 - ANA MENU", BEYAZ)
                    draw_text(38, 23, "3 - KAYDET VE CIKIS", KIRMIZI)
                    draw_text(38, 27, "FAREYLE SEC VEYA KLAVYE 1 / 2 / 3 TUSUNA BAS", 8)
                    
                    # Input
                    if msvcrt.kbhit():
                        key = msvcrt.getch()
                        if key == b'1' or key == ord('1'):
                            reset_game(False)
                            game_state['screen'] = 'GAME'
                        elif key == b'2' or key == ord('2'):
                            reset_game(True)
                            game_state['screen'] = 'GAME'
                        elif key == b'3' or key == ord('3'):
                            game_state['screen'] = 'MENU'
                
                # Kucak bekle
                time.sleep(0.035)
    
    except KeyboardInterrupt:
        pass
    finally:
        # Temizlik
        try:
            import ctypes
            ctypes.windll.user32.ShowCursor(True)
        except:
            pass
        try:
            os.system('color 0F' if os.name == 'nt' else '')
            os.system('cls')
        except:
            pass
        print(f"\nXSX ASCII FIGHTER KAPATILDI. KAYIT: {game_state['save_path']}")

def draw_game_ui():
    """Oyun duzen UI"""
    now = time.time() * 1000
    is_jumping = game_state['jump_until'] > now
    jump_flag = 1 if is_jumping else 0
    
    # Eylemleri güncelle
    p1_action = game_state['p1_action'] if hasattr(game_state, 'p1_action_until') and now < game_state['p1_action_until'] else 'NONE'
    p2_action = game_state['p2_action'] if hasattr(game_state, 'p2_action_until') and now < game_state['p2_action_until'] else 'NONE'
    guard_flag = 1 if (game_state['guard_until'] and now * 1000 < game_state['guard_until']) else 0
    
    # Etki flag
    eff_flag = 0
    eff_txt = ""
    if game_state['show_effects'] and game_state['effect_until'] and now * 1000 < game_state['effect_until'] and game_state['effect_text']:
        eff_flag = 1
        eff_txt = game_state['effect_text']
    
    is_boss = game_state['level'] % 5 == 0
    enemy_color = MAVİ if is_boss else KIRMIZI
    
    # Frame key
    frame_key = f"{game_state['screen']}|{game_state['level']}|{game_state['player_x']}|{game_state['enemy_x']}|{game_state['p1_walk_step']}|{game_state['p2_walk_step']}|{jump_flag}|{p1_action}|{p2_action}|{guard_flag}|{eff_flag}|{eff_txt}|{game_state['player_hp']}|{game_state['enemy_hp']}|{game_state['energy']}|{game_state['enemy_energy']}|{game_state['combo']}|{game_state['message']}|{os.get_terminal_size().columns}|{os.get_terminal_size().rows}"
    
    if frame_key == game_state['last_frame_key']:
        return
    game_state['last_frame_key'] = frame_key
    
    # UI bilgileri
    draw_text(4, 6, f"CAN: {game_state['player_hp']}/{max(1, BASE_PLAYER_HP)}".ljust(30), YESIL)
    draw_text(98, 6, f"CAN: {game_state['enemy_hp']}".ljust(30), enemy_color)
    draw_text(4, 7, draw_bar(game_state['player_hp'], max(1, BASE_PLAYER_HP)), YESIL)
    draw_text(98, 7, draw_bar(game_state['enemy_hp'], 100), enemy_color)
    draw_text(4, 8, f"ENERJI: {game_state['energy']} | KOMBO: {game_state['combo']} | {game_state['difficulty']}".ljust(36), MAVİ)
    draw_text(98, 8, f"ENERJI: {game_state['enemy_energy']}".ljust(30), MAVİ)
    draw_text(4, 34, game_state['message'].ljust(126), SARI)
    
    # Karakterleri ciz
    ground_y = 32
    
    # Fighter 1 (Player)
    sprite = [
        "     ..::::..     ",
        "    ( .    . )    ",
        "     \\  --  /     ",
        "       .::.       ",
        "   ..::::::::..   ",
        "  .::::.|#|.::::. ",
        ".::::..|#|.::::. ",
        "   ..   |#|   ..  ",
        "        |#|       ",
        "       /   \\      ",
        "      /     \\     ",
        "     ..::::..     "
    ]
    start_y = max(8, ground_y - len(sprite))
    draw_x = max(2, min(110, game_state['player_x']))
    
    for i, line in enumerate(sprite):
        target_y = start_y + i
        if target_y >= 32:
            break
        draw_text(draw_x, target_y, line, YESIL)
    
    # Fighter 2 (Enemy)
    sprite = [
        "    ..::::::..    ",
        "   .::::::::::.   ",
        "   ( # .  . # )   ",
        "    \\  .--.  /    ",
        "  ..::::::::::..  ",
        ".::::::|#|::::::.",
        ".:::::..|#|..:::::",
        " .::::..|#|..::::.",
        "   .::..|#|..::.  ",
        "      ..|#|..     ",
        "      /     \\     ",
        "     /       \\    "
    ]
    start_y = max(8, ground_y - len(sprite))
    draw_x = max(2, min(110, game_state['enemy_x']))
    
    # Dusmani ters cevir
    for i, line in enumerate(sprite):
        target_y = start_y + i
        if target_y >= 32:
            break
        reversed_line = line[::-1]
        draw_text(draw_x + 110 - len(reversed_line), target_y, reversed_line, enemy_color if not is_boss else MAVİ)
    
    # Efectler
    if eff_txt:
        mid_x = max(6, min(108, (game_state['player_x'] + game_state['enemy_x']) // 2 - 4))
        draw_text(mid_x, 12, eff_txt, game_state['effect_color'] if hasattr(game_state, 'effect_color') else SARI)

if __name__ == "__main__":
    main()