#!/usr/bin/env powershell
# XSX ASCII FIGHTER - 50 LEVEL ARENA (Simplified Version)
# Oyun klavy ile oynanir: W=Zipla, A/D=Hareket, F=Yumruk, G=Tekme, S=Savun, E=Ozel

# Oyun durumu
$maxLevel = 50
$level = 1
$wins = 0
$losses = 0
$difficulty = "NORMAL"
$showEffects = $true
$p1 = 16
$p2 = 104
$hp1 = 120
$maxHp1 = 120
$hp2 = 100
$maxHp2 = 100
$energy = 65
$enemyEnergy = 50
$combo = 0
$message = "50 LEVEL ARENA HAZIR!"
$jumpUntil = [datetime]::MinValue
$lastAI = [datetime]::UtcNow
$guardUntil = [datetime]::MinValue
$lastAttack = [datetime]::MinValue
$effectText = ""
$effectUntil = [datetime]::MinValue
$lastFrameKey = ""
$lastScreen = ""

# Kayit dosyasi yolu
$saveDir = Join-Path $env:LOCALAPPDATA "XSX_ASCII_FIGHTER"
if (-not (Test-Path -LiteralPath $saveDir)) {
    New-Item -ItemType Directory -Path $saveDir -Force | Out-Null
}
$savePath = Join-Path $saveDir "CMD_KAYET"

# Zorluk degistirme
function CycleDifficulty {
    if ($difficulty -eq "KOLAY") { $difficulty = "NORMAL" }
    elseif ($difficulty -eq "NORMAL") { $difficulty = "ZOR" }
    elseif ($difficulty -eq "ZOR") { $difficulty = "KOLAY" }
    # Kaydet
    $saveData = "LEVEL=$level`nWINS=$wins`nLOSSES=$losses`nDIFFICULTY=$difficulty`nEFFECTS=$(( $showEffects ? 1 : 0 ))`nHP1=$hp1"
    Set-Content -LiteralPath $savePath -Value $saveData -Encoding UTF8
}

# Kaydetme
function SaveGame {
    $saveData = "LEVEL=$level`nWINS=$wins`nLOSSES=$losses`nDIFFICULTY=$difficulty`nEFFECTS=$(( $showEffects ? 1 : 0 ))`nHP1=$hp1"
    Set-Content -LiteralPath $savePath -Value $saveData -Encoding UTF8
}

# Yukleme
function LoadGame {
    if (-not (Test-Path -LiteralPath $savePath)) { return }
    try {
        $content = Get-Content -LiteralPath $savePath -ErrorAction Stop
        foreach ($line in $content) {
            if ($line -match "^LEVEL=(\d+)$") { $level = [int]$matches[1] }
            if ($line -match "^WINS=(\d+)$") { $wins = [int]$matches[1] }
            if ($line -match "^LOSSES=(\d+)$") { $losses = [int]$matches[1] }
            if ($line -match "^DIFFICULTY=(KOLAY|NORMAL|ZOR)$") { $difficulty = $matches[1] }
            if ($line -match "^EFFECTS=(\d)$") { $showEffects = $matches[1] -eq 1 }
            if ($line -match "^HP1=(\d+)$") { if ($matches[1] -gt 0) { $hp1 = $matches[1] } }
        }
    }
}
[void](LoadGame)

# Dusman HP'si
function GetEnemyMaxHp($lvl) {
    $lvlClamped = [int][Math]::Max(1, [Math]::Min($maxLevel, $lvl))
    $base = 100 + (($lvlClamped - 1) * 28)
    if ($lvlClamped % 5 -eq 0) { return [int][Math]::Round($base * 1.65) }
    return $base
}

# Dusman gecikme
function GetEnemyAIDelayMs($lvl) {
    $lvlClamped = [int][Math]::Max(1, [Math]::Min($maxLevel, $lvl))
    $delay = [int][Math]::Max(160, 580 - (($lvlClamped - 1) * 9))
    if ($lvlClamped % 5 -eq 0) { $delay = [int][Math]::Max(135, $delay - 25) }
    if ($difficulty -eq "KOLAY") { $delay = [int]($delay * 1.2) }
    elseif ($difficulty -eq "ZOR") { $delay = [int]($delay * 0.85) }
    return $delay
}

# Oyunu sifirla
function ResetGame($restartFromLevel1=$false) {
    if ($restartFromLevel1) { $level = 1; $hp1 = $maxHp1; $combo = 0 }
    else {
        $level = [int][Math]::Max(1, [Math]::Min($maxLevel, $level))
        if ($hp1 -le 0) { $hp1 = $maxHp1 }
        else { $hp1 = [int][Math]::Min($maxHp1, $hp1 + 40) }
    }
    $maxHp2 = GetEnemyMaxHp $level
    $hp2 = $maxHp2
    $p1 = 16; $p2 = 104; $energy = 65; $enemyEnergy = 50 + [int][Math]::Min(55, ($level * 2))
    $effectText = ""; $effectUntil = [datetime]::MinValue; $combo = 0
    $message = if ($level -eq 1) { "LEVEL 1/50 BASLADI! ESC: Ayarlar/Menu" } else { "LEVEL $level/50 BASLADI! ESC: Ayarlar/Menu" }
    [void](SaveGame)
    $jumpUntil = [datetime]::MinValue; $lastAI = [datetime]::UtcNow; $guardUntil = [datetime]::MinValue
    $lastAttack = [datetime]::MinValue; $lastFrameKey = ""; $lastScreen = ""; $screen = "GAME"
}

# Konsol ayarlari
try { [Console]::Title = "XSX ASCII FIGHTER - 50 LEVEL ARENA"; [Console]::CursorVisible = $false } catch {}

# Karakter spritleri (basit)
$playerChars = @(
    "     ..::::..     ", "    ( .    . )    ", "     \  --  /     ",
    "       .::.       ", "   ..::::::::..   ", "  .::::.|#|.::::. ",
    " .::::..|#|.::::. ", "   ..   |#|   ..  ", "        |#|       ",
    "       /   \      ", "      /     \     ", "     ..::::..     "
)
$enemyChars = @(
    "    ..::::::..    ", "   .::::::::::.   ", "   ( # .  . # )   ",
    "    \  .--.  /    ", "  ..::::::::::..  ", " .::::::|#|::::::.",
    " .:::::..|#|..:::::", " .::::..|#|..::::.", "   .::..|#|..::.  ",
    "      ..|#|..     ", "      /     \     ", "     /       \    "
)

# Metin cikartma
function DrawText($localX, $localY, $text, $color="Gray") {
    if ($localX -lt 0 -or $localY -lt 0) { return }
    $coordX = $localX + 0
    $coordY = $localY + 0
    if ($coordX -lt 0 -or $coordY -lt 0 -or $coordY -ge 40 -or $coordX -ge 130) { return }
    $text = $text.Substring(0, [Math]::Min($text.Length, 130 - $coordX))
    try { [Console]::ForegroundColor = $color; [Console]::SetCursorPosition($coordX, $coordY); [Console]::Write($text) } catch {}
}

function DrawBar($value, $maxValue) {
    if ($maxValue -le 0) { $maxValue = 100 }
    $ratio = [double]$value / [double]$maxValue
    $full = [int][Math]::Round([double]$ratio * 28)
    return ("#" * $full) + ("." * (28 - $full))
}

function DrawFighter($x, $y, $flip, $color) {
    $sprite = if ($flip) { $enemyChars } else { $playerChars }
    $startY = [Math]::Max(8, $y - $sprite.Length)
    $drawX = [Math]::Max(2, [Math]::Min(110, $x))
    foreach ($i in 0..$sprite.Length) {
        $line = $sprite[$i]
        if ($flip) { $line = -join ($line.ToCharArray() | [Array]::Reverse) }
        if ($startY + $i -ge 8 -and $startY + $i -le 30) { DrawText $drawX ($startY + $i) $line $color }
    }
}

# Menu
function DrawMenu {
    [Console]::Clear()
    [Console]::ForegroundColor = "Green"
    DrawText 36 4 "################################################################"
    DrawText 46 6 "XSX ASCII FIGHTER - 50 LEVEL ARENA"
    DrawText 50 8 "DOT & BOSS WARRIORS (CMD_KAYET)"
    DrawText 36 10 "################################################################"
    DrawText 46 14 ("[ 1 ] KALDIGIM YERDEN DEVAM ET (LEVEL " + $level + "/50)")
    DrawText 46 17 "[ 2 ] YENI OYUN BASLAT (LEVEL 1)"
    DrawText 46 20 "[ 3 ] AYARLAR VE KONTROLLER"
    DrawText 46 23 "[ 4 ] CIKIS"
    DrawText 34 28 "Kayit Dosyasi: CMD_KAYET (Otomatik kaydedilir)"
    DrawText 34 30 "Oyun Icinde ESC: Menuye don"
    DrawText 34 32 "W: Zipla | A/D: Yurume | F: Yumruk | G: Tekme | S: Savun | E: Ozel"
    DrawText 34 35 ("Galibiyet: " + $wins + "  |  Yeniligi: " + $losses + "  |  Zorluk: " + $difficulty)
}

# Oyun Döngüsü
function GameLoop {
    # Basit fight - player vs enemy
    # Player kontrolu
    if ($host.UI.RawUI.KeyAvailable) {
        $key = $host.UI.RawUI.ReadKey().Key
        switch ($key) {
            'W' { $jumpUntil = [datetime]::UtcNow.AddMilliseconds(500); $message = "ZIPLAMA!" }
            'A' { $p1 = [Math]::Max(3, $p1-2); $message = "SOLA HAREKET!" }
            'D' { $p1 = [Math]::Min(108, $p1+2); $message = "SAGA HAREKET!" }
            'F' { if ($energy -ge 10) { $energy = [Math]::Min(100, $energy-10); $hp2 = [Math]::Max(0, $hp2-15); $combo++; $message = "YUMRUK! HASAR: 15" } }
            'G' { if ($energy -ge 15) { $energy = [Math]::Min(100, $energy-15); $hp2 = [Math]::Max(0, $hp2-20); $combo++; $message = "TEKME! HASAR: 20" } }
            'S' { $guardUntil = [datetime]::UtcNow.AddMilliseconds(500); $message = "SAVUNMA!" }
            'E' { if ($energy -ge 25) { $energy = [Math]::Min(100, $energy-25); $hp2 = [Math]::Max(0, $hp2-30); $combo++; $message = "OZEL SALDIRI! HASAR: 30" } }
            '1' { ResetGame $false }
            '2' { ResetGame $true }
            '3' { $showEffects = -not $showEffects; SaveGame }
            '4' { $host.UI.RawUI.Keys.CapsLock = $false } # Placeholder
            '5' { $host.UI.RawUI.Keys.Control_IsKeyDown } # Placeholder
            '6' { $host.UI.RawUI.Keys.Control_IsKeyDown } # Placeholder
            '7' { $host.UI.RawUI.Keys.Control_IsKeyDown } # Placeholder
            'Esc' { $host.UI.RawUI.Keys.Control_IsKeyDown = $true } # placeholder
        }
    }
    
    # Dusman hareketi
    $now = [datetime]::UtcNow
    if (($now - $lastAI).TotalMilliseconds -gt 500) {
        $lastAI = $now
        $isBoss = $level % 5 -eq 0
        $enemyEnergy = [Math]::Min(100, $enemyEnergy + 2)
        $distance = [Math]::Abs($p2 - $p1)
        if ($distance -gt 30) {
            if ($p2 -gt $p1) { $p2 = $p1 + 10 } else { $p2 = $p1 - 10 }
        } else {
            $r = Get-Random 1 4
            if ($r -eq 1) { $message = if ($isBoss) { "BOSS YUMRUK!" } else { "RAKIP YUMRUK!" } }
            elseif ($r -eq 2) { $message = if ($isBoss) { "BOSS TEKME!" } else { "RAKIP TEKME!" } }
            elseif ($r -eq 3 -and $enemyEnergy -ge 20) { $hp1 = [Math]::Max(0, $hp1-10) }
            else { $message = if ($isBoss) { "BOSS SALDIRDI!" } else { "RAKIP SALDIRDI!" } }
        }
        if ($now - $guardUntil -lt 0) { $message = "SAVUNMA ACTIF!" }
        $hp1 = [Math]::Max(0, $hp1 - 5)
    }
    
    # Level bitimi kontrol
    if ($hp2 -le 0) { $wins++; $level++; SaveGame; $message = "KAZANDIN! LEVEL $level/50" }
    if ($hp1 -le 0) { $losses++; SaveGame; $message = "LEVEL $level/50'DE YENILDIN! KALDIGINDAN DEVAM ET!" }
}

# Ana loop
try {
    [Console]::Title = "XSX ASCII FIGHTER"
    [Console]::CursorVisible = $false
    
    while ($true) {
        if ($screen -eq "MENU") {
            DrawMenu
            if ($host.UI.RawUI.KeyAvailable) {
                $k = $host.UI.RawUI.ReadKey().Key
                switch ($k) {
                    '1' { ResetGame $false }
                    '2' { ResetGame $true }
                    '3' { $showEffects = -not $showEffects; SaveGame }
                    '4' { break }
                }
            }
        } elseif $screen -eq "GAME" {
            GameLoop
        } else { break }
    }
} catch { Write-Host "Hata: $_" -ForegroundColor Red }
Write-Host "Oyun kapandi." -ForegroundColor Cyan