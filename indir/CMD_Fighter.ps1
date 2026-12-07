#!/usr/bin/env powershell
# XSX ASCII FIGHTER - 50 LEVEL ARENA (Final Simple Version)
# Oyun klavy ile oynanir: A/D=Hareket, W=Zipla, F=Yumruk, G=Tekme, S=Savun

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

# Zorluk degistirme - if/else yerine ternary kullanmiyor
function CycleDifficulty {
    if ($difficulty -eq "KOLAY") { $difficulty = "NORMAL" }
    elseif ($difficulty -eq "NORMAL") { $difficulty = "ZOR" }
    elseif ($difficulty -eq "ZOR") { $difficulty = "KOLAY" }
    # Kaydet - if/else ile $((...)) yerine [int] kullanimi
    $showEffVal = 1
    if (-not $showEffects) { $showEffVal = 0 }
    $saveData = "LEVEL=$level`nWINS=$wins`nLOSSES=$losses`nDIFFICULTY=$difficulty`nEFFECTS=$showEffVal`nHP1=$hp1"
    Set-Content -LiteralPath $savePath -Value $saveData -Encoding UTF8
}

# Kaydetme
function SaveGame {
    $showEffVal = 1
    if (-not $showEffects) { $showEffVal = 0 }
    $saveData = "LEVEL=$level`nWINS=$wins`nLOSSES=$losses`nDIFFICULTY=$difficulty`nEFFECTS=$showEffVal`nHP1=$hp1"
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
            if ($line -match "^EFFECTS=(\d)$") { if ($matches[1] -eq 1) { $showEffects = $true } else { $showEffects = $false } }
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
try { [Console]::Title = "XSX ASCII FIGHTER"; [Console]::CursorVisible = $false } catch {}

# Karakter spritleri (basit)
$playerSprite = @()
$enemySprite = @()

# Metin cikartma
function DrawText($localX, $localY, $text, $color="Gray") {
    if ($localX -lt 0 -or $localY -lt 0) { return }
    $absX = $localX
    $absY = $localY
    if ($absX -lt 0 -or $absY -lt 0 -or $absY -ge 40 -or $absX -ge 120) { return }
    $text = $text.Substring(0, [Math]::Min($text.Length, 120 - $absX))
    try { [Console]::ForegroundColor = $color; [Console]::SetCursorPosition($absX, $absY); [Console]::Write($text) } catch {}
}

function DrawBar($value, $maxValue) {
    if ($maxValue -le 0) { $maxValue = 100 }
    $ratio = [double]$value / [double]$maxValue
    $full = [int][Math]::Round([double]$ratio * 28)
    return ("#" * $full) + ("." * (28-$full))
}

function DrawFighter($x, $y, $flip, $color) {
    # Basit fighter cizimi
    $sprite = $playerSprite
    $startY = [Math]::Max(8, $y - $sprite.Length)
    $drawX = [Math]::Max(2, [Math]::Min(100, $x))
    foreach ($i in 0..$sprite.Length) {
        $line = $sprite[$i]
        if ($startY + $i -ge 8 -and $startY + $i -le 30) { DrawText $drawX ($startY + $i) $line $color }
    }
}

# Menu
function DrawMenu {
    [Console]::Clear()
    [Console]::ForegroundColor = "Green"
    DrawText 36 4 "XSX ASCII FIGHTER"
    DrawText 46 6 "LEVEL $level/50"
    DrawText 50 8 "Baslat: 1  Cikis: 4"
    DrawText 34 28 "Kayit: CMD_KAYET"
    DrawText 34 30 "Kontrol: W/A/D/F/G/S/E"
}

# Oyun Döngüsü
function GameLoop {
    # Basit input handling
    if ($host.UI.RawUI.KeyAvailable) {
        $key = $host.UI.RawUI.ReadKey().Key
        switch ($key) {
            'W' { $jumpUntil = [datetime]::UtcNow.AddMilliseconds(500); $message = "ZIPLAMA!" }
            'A' { $p1 = [Math]::Max(3, $p1-2); $message = "SOLA HAREKET!" }
            'D' { $p1 = [Math]::Min(108, $p1+2); $message = "SAGA HAREKET!" }
            'F' { if ($energy -ge 10) { $energy = [Math]::Min(100, $energy-10); $hp2 = [Math]::Max(0, $hp2-15); $combo++; $message = "YUMRUK! HASAR: 15" } }
            'G' { if ($energy -ge 15) { $energy = [Math]::Min(100, $energy-15); $hp2 = [Math]::Max(0, $hp2-20); $combo++; $message = "TEKME! HASAR: 20" } }
            'S' { $guardUntil = [datetime]::UtcNow.AddMilliseconds(500); $message = "SAVUNMA!" }
            'E' { if ($energy -ge 25) { $energy = [Math]::Min(100, $energy-25); $hp2 = [Math]::Max(0, $hp2-30); $combo++; $message = "OZEL! HASAR: 30" } }
            '1' { ResetGame $false }
            '2' { ResetGame $true }
        }
    }
    
    # Dusman
    $now = [datetime]::UtcNow
    if (($now - $lastAI).TotalMilliseconds -gt 500) {
        $lastAI = $now
        $hp1 = [Math]::Max(0, $hp1 - 5)
        $message = "Dusman vurdu!"
    }
    
    # Level bitimi
    if ($hp2 -le 0) { $wins++; $level++; $message = "KAZANDIN! LEVEL $level/50" }
    if ($hp1 -le 0) { $losses++; $message = "LEVEL $level/50'DE YENILDIN!" }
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