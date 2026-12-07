#!/usr/bin/env powershell
# XSX ASCII FIGHTER - 50 LEVEL ARENA
# Oyun klavy ile oynanir: W=Zipla, A/D=Hareket, F=Yumruk, G=Tekme, S=Savun, E=Ozel

# Renkler
$ren_kirmizi = "Red"
$ren_yesil = "Green"
$ren_yesil_koyu = "DarkGreen"
$ren_sari = "Yellow"
$ren_beyaz = "White"
$ren_mor = "Magenta"
$ren_cyan = "Cyan"
$ren_siyah = "Black"
$ren_turuncu = "Orange"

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
$message = "50 LEVEL ARENA HAZIR! KALDIGINDAN DEVAM EDEBILIRSIN."
$jumpUntil = [datetime]::MinValue
$lastAI = [datetime]::UtcNow
$guardUntil = [datetime]::MinValue
$lastAttack = [datetime]::MinValue
$effectText = ""
$effectColor = "Yellow"
$effectUntil = [datetime]::MinValue
$lastFrameKey = ""
$lastScreen = ""

# Kayit dosyasi yolu
$saveDir = Join-Path $env:LOCALAPPDATA "XSX_ASCII_FIGHTER"
if (-not (Test-Path -LiteralPath $saveDir)) {
    New-Item -ItemType Directory -Path $saveDir -Force | Out-Null
}
$savePath = Join-Path $saveDir "CMD_KAYET"

# Zorluk degistirme fonksiyonu
function CycleDifficulty {
    switch ($difficulty) {
        "KOLAY"  { $difficulty = "NORMAL" }
        "NORMAL" { $difficulty = "ZOR" }
        "ZOR"    { $difficulty = "KOLAY" }
    }
    # Kaydet
    $lines = @("LEVEL=$level", "WINS=$wins", "LOSSES=$losses", "DIFFICULTY=$difficulty", "EFFECTS=$($showEffects ? 1 : 0)", "HP1=$hp1")
    Set-Content -LiteralPath $savePath -Value $lines -Encoding UTF8
    Write-Host "Zorluk degistirildi: $difficulty" -ForegroundColor Yellow
}

# Kaydetme fonksiyonu
function SaveGame {
    try {
        $lvlSafe = [Math]::Max(1, [Math]::Min($maxLevel, $level))
        $lines = @("LEVEL=$lvlSafe", "WINS=$wins", "LOSSES=$losses", "DIFFICULTY=$difficulty", "EFFECTS=$($showEffects ? 1 : 0)", "HP1=$hp1")
        Set-Content -LiteralPath $savePath -Value $lines -Encoding UTF8
        return $true
    } catch {
        Write-Host "Kayit yapilamadi!" -ForegroundColor Red
        return $false
    }
}

# Yukleme fonksiyonu
function LoadGame {
    if (-not (Test-Path -LiteralPath $savePath)) { return $false }
    try {
        $content = Get-Content -LiteralPath $savePath -ErrorAction Stop
        foreach ($line in $content) {
            if ($line -match "^LEVEL=(\d+)$") { $level = [Math]::Max(1, [Math]::Min($maxLevel, [int]$matches[1])) }
            if ($line -match "^WINS=(\d+)$") { $wins = [Math]::Max(0, [int]$matches[1]) }
            if ($line -match "^LOSSES=(\d+)$") { $losses = [Math]::Max(0, [int]$matches[1]) }
            if ($line -match "^DIFFICULTY=(KOLAY|NORMAL|ZOR)$") { $difficulty = $matches[1] }
            if ($line -match "^EFFECTS=(\d)$") { $showEffects = ($matches[1] -eq 1) }
            if ($line -match "^HP1=(\d+)$") { 
                $loadedHp = [int]$matches[1]
                if ($loadedHp -gt 0) { $hp1 = [Math]::Min($maxHp1, $loadedHp) }
            }
        }
        Write-Host "Kayit yuklendi! Level: $level" -ForegroundColor Cyan
        return $true
    } catch {
        Write-Host "Kayit bulunamadi, yeni oyun basliyor." -ForegroundColor Yellow
        return $false
    }
}

# Oyunu baslatici kaydet/yukle
[void](LoadGame)

# Dusman maksimum HP hesapla
function GetEnemyMaxHp($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($maxLevel, $lvl))
    $base = 100 + (($lvlClamped - 1) * 28)
    if ($lvlClamped % 5 -eq 0) { # Boss level
        return [int][Math]::Round($base * 1.65)
    }
    return $base
}

# Dusman gecikme suresi
function GetEnemyAIDelayMs($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($maxLevel, $lvl))
    $delay = [Math]::Max(160, 580 - (($lvlClamped - 1) * 9))
    if ($lvlClamped % 5 -eq 0) { $delay = [Math]::Max(135, $delay - 25) }
    if ($difficulty -eq "KOLAY") { $delay = [int]($delay * 1.2) }
    elseif ($difficulty -eq "ZOR") { $delay = [int]($delay * 0.85) }
    return $delay
}

# Dusman hasar orani
function GetEnemyDamageScale($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($maxLevel, $lvl))
    $scale = (1.0 + (($lvlClamped - 1) * 0.08)) * (1.0) # Basit multiplier
    if ($lvlClamped % 5 -eq 0) { $scale = $scale + 0.30 }
    return $scale
}

# Oyunu sifirla
function ResetGame($restartFromLevel1=$false) {
    if ($restartFromLevel1) {
        $level = 1
        $hp1 = $maxHp1
        $combo = 0
    } else {
        $level = [Math]::Max(1, [Math]::Min($maxLevel, $level))
        if ($hp1 -le 0) { $hp1 = $maxHp1 }
        else { $hp1 = [Math]::Min($maxHp1, $hp1 + 40) }
    }
    $maxHp2 = GetEnemyMaxHp $level
    $hp2 = $maxHp2
    $p1 = 16
    $p2 = 104
    $energy = 65
    $enemyEnergy = 50 + [Math]::Min(55, ($level * 2))
    $effectText = ""
    $effectUntil = [datetime]::MinValue
    $combo = 0
    $message = if ($level -eq 1) { "LEVEL 1/50 BASLADI! ESC: Ayarlar/Menu" } else { "LEVEL $level/50 BASLADI! ESC: Ayarlar/Menu" }
    # Kaydet
    [void](SaveGame)
    $jumpUntil = [datetime]::MinValue
    $lastAI = [datetime]::UtcNow
    $guardUntil = [datetime]::MinValue
    $lastAttack = [datetime]::MinValue
    $lastFrameKey = ""
    $lastScreen = ""
    $screen = "GAME"
}

# Konsol ayarları
try {
    [Console]::Title = "XSX ASCII FIGHTER - 50 LEVEL ARENA"
    [Console]::CursorVisible = $false
} catch {}

# Karakter spritleri
$playerSprite = @(
    "     ..::::..     ",
    "    ( .    . )    ",
    "     \  --  /     ",
    "       .::.       ",
    "   ..::::::::..   ",
    "  .::::.|#|.::::. ",
    " .::::..|#|.::::. ",
    "   ..   |#|   ..  ",
    "        |#|       ",
    "       /   \      ",
    "      /     \     ",
    "     ..::::..     "
)

$enemySprite = @(
    "    ..::::::..    ",
    "   .::::::::::.   ",
    "   ( # .  . # )   ",
    "    \  .--.  /    ",
    "  ..::::::::::..  ",
    " .::::::|#|::::::.",
    " .:::::..|#|..:::::",
    " .::::..|#|..::::.",
    "   .::..|#|..::.  ",
    "      ..|#|..     ",
    "      /     \     ",
    "     /       \    "
)

# Floor ve duzenleme fonksiyonları
function GetOffsetX { [Math]::Max(0, [int][Math]::Floor(([Console]::WindowWidth - 136) / 2)) }
function GetOffsetY { [Math]::Max(0, [Math]::Floor(([Console]::WindowHeight - 42) / 2)) }

function DrawText($localX, $localY, $text, $color="Gray") {
    if ($localX -lt 0 -or $localY -lt 0) { return }
    $absX = $localX + GetOffsetX
    $absY = $localY + GetOffsetY
    if ($absX -lt 0 -or $absY -lt 0 -or $absY -ge [Console]::WindowHeight -or $absX -ge [Console]::WindowWidth) { return }
    
    $maxLen = [Console]::WindowWidth - $absX
    if ($text.Length -gt $maxLen) { $text = $text.Substring(0, $maxLen) }
    
    try {
        [Console]::ForegroundColor = $color
        [Console]::SetCursorPosition($absX, $absY)
        [Console]::Write($text)
    } catch {}
}

function DrawBar($value, $maxValue=100) {
    if ($maxValue -le 0) { $maxValue = 100 }
    $ratio = [Math]::Max(0.0, [Math]::Min(1.0, [double]$value / [double]$maxValue))
    $full = [int][Math]::Round($ratio * 28)
    return ("#" * $full) + ("." * (28-$full))
}

function IsBossLevel($lvl) { return $lvl % 5 -eq 0 }

function DrawFighter($x, $groundY, $flip, $color, $isBoss, $isJumping, $actionState, $isGuarding, $walkStep=0) {
    $legStep = if ($walkStep -eq 0) { "     ..     ..    " } else { "   ..         ..  " }
    
    $sprite = if ($isBoss) {
        @(
            "    ..::::::..    ",
            "   .::::::::::.   ",
            "   ( # .  . # )   ",
            "    \  .--.  /    ",
            "  ..::::::::::..  ",
            " .::::::|#|::::::.",
            " .:::::..|#|..:::::",
            " .::::..|#|..::::.",
            "   .::..|#|..::.  ",
            "      ..|#|..     ",
            "      /     \     ",
            "     /       \    "
        )
    } else {
        @(
            "     ..::::..     ",
            "    ( .    . )    ",
            "     \  --  /     ",
            "       .::.       ",
            "   ..::::::::..   ",
            "  .::::.|#|.::::. ",
            " .::::..|#|.::::. ",
            "   ..   |#|   ..  ",
            "        |#|       ",
            "       /   \      ",
            "      /     \     ",
            $legStep
        )
    }
    
    $jumpOffset = if ($isJumping) { 5 } else { 0 }
    $startY = [Math]::Max(12, $groundY - $sprite.Length - $jumpOffset)
    $drawX = [Math]::Max(3, [Math]::Min(112, $x))
    
    if ($isJumping) { DrawText $drawX ($groundY - 1) "==========" "DarkGray" }
    
    foreach ($i in 0..$sprite.Length) {
        if ($i -ge $sprite.Length) { break }
        $line = $sprite[$i]
        if ($flip) {
            $chars = $line.ToCharArray()
            [Array]::Reverse($chars)
            $line = -join $chars
        }
        $targetY = $startY + $i
        if ($targetY -ge 32) { break }
        DrawText $drawX $targetY $line $color
    }
    
    $midRow = [Math]::Min(31, $startY + 5)
    $lowRow = [Math]::Min(31, $startY + 9)
    
    if (-not $flip) {
        if ($actionState -eq "PUNCH") { DrawText $drawX $midRow "=====> (O)" "Yellow" }
        elseif ($actionState -eq "KICK") { DrawText $drawX $lowRow "=====>/" "Red" }
        elseif ($actionState -eq "SPECIAL") { DrawText $drawX $midRow ">>>====> ***" "Cyan" }
        if ($isGuarding) {
            DrawText $drawX $midRow "[|]" "Blue"
            DrawText $drawX $midRow "[|]" "Blue"
            DrawText $drawX $midRow "[|]" "Blue"
        }
    } else {
        if ($actionState -eq "PUNCH") { DrawText [Math]::Max(3, $drawX - 10) $midRow "(O) <=====" "Yellow" }
        elseif ($actionState -eq "KICK") { DrawText [Math]::Max(3, $drawX - 8) $lowRow "\\<=====" "Magenta" }
        elseif ($actionState -eq "SPECIAL") { DrawText [Math]::Max(3, $drawX - 13) $midRow "*** <====<<<" "Magenta" }
        if ($isGuarding) {
            DrawText [Math]::Max(3, $drawX - 4) [Math]::Max(11, $midRow - 1) "[|]" "Blue"
            DrawText [Math]::Max(3, $drawX - 4) $midRow "[|]" "Blue"
            DrawText [Math]::Max(3, $drawX - 4) [Math]::Min(31, $midRow + 1) "[|]" "Blue"
        }
    }
    return $startY
}

function DrawEffect($text, $color) {
    if (-not $showEffects) { return }
    if ([datetime]::UtcNow -lt $effectUntil -and $text -ne "") {
        $midX = [Math]::Max(6, [Math]::Min(108, [int][Math]::Floor(($p1 + $p2) / 2) - 4))
        DrawText $midX 12 $text $color
    }
}

function SetEffect($text, $color="Yellow", $durationMs=300) {
    $effectText = $text
    $effectColor = $color
    $effectUntil = [datetime]::UtcNow.AddMilliseconds($durationMs)
}

function SetP1Action($act, $durationMs=250) {
    $p1Action = $act
    $p1ActionUntil = [datetime]::UtcNow.AddMilliseconds($durationMs)
}

function SetP2Action($act, $durationMs=270) {
    $p2Action = $act
    $p2ActionUntil = [datetime]::UtcNow.AddMilliseconds($durationMs)
}

function DrawButton($x, $text) { DrawText $x 37 ("[ " + $text + " ]") "Yellow" }

function DrawSceneFrame {
    $topLine = "+" + ("=" * 132) "+"
    $botLine = "+" + ("=" * 132) "+"
    DrawText 0 0 $topLine "Cyan"
    DrawText 0 41 $botLine "Cyan"
    for ($row = 1; $row -lt 41; $row++) {
        DrawText 0 $row "|" "DarkCyan"
        DrawText 132 $row "|" "DarkCyan"
    }
}

function DrawMenu {
    DrawSceneFrame
    DrawText 36 4 "################################################################" "Green"
    DrawText 46 6 "XSX ASCII FIGHTER - 50 LEVEL GENIS ARENA" "Cyan"
    DrawText 50 8 "DOT & BOSS WARRIORS (CMD_KAYET)" "Yellow"
    DrawText 36 10 "################################################################" "Green"
    DrawText 46 14 ("[ 1 ] KALDIGIM YERDEN DEVAM ET (LEVEL " + $level + "/50)") "Green"
    DrawText 46 17 "[ 2 ] YENI OYUN BASLAT (LEVEL 1)" "White"
    DrawText 46 20 "[ 3 ] AYARLAR VE KONTROLLER" "Cyan"
    DrawText 46 23 "[ 4 ] CIKIS" "Red"
    DrawText 34 28 "Kayit Dosyasi: CMD_KAYET (Otomatik kaydedilir, kaldigin levelden devam eder)" "Yellow"
    DrawText 34 30 "Oyun Icinde ESC: Duraklat / Ayarlar / Ana Menu / Cikis" "Cyan"
    DrawText 34 32 "W: Zipla | A/D: Yurume | F: Yumruk | G: Tekme | S: Savun | E: Ozel" "Gray"
    DrawText 34 35 ("Galibiyet: " + $wins + "  |  Yeniligi: " + $losses + "  |  Zorluk: " + $difficulty + "  |  Hedef: 50 Level") "Green"
}

function DrawPauseOrSettings($titleText, $fromGame=$true) {
    DrawSceneFrame
    DrawText 36 3 "================================================================" "Yellow"
    DrawText 52 5 $titleText "Cyan"
    DrawText 36 7 "================================================================" "Yellow"
    
    if ($fromGame) {
        DrawText 44 11 "[ 1 ] OYUNA DEVAM ET (ESC / 1)" "Green"
    } else {
        DrawText 44 11 "[ 1 ] ANA MENUYE DON (ESC / 1)" "Green"
    }
    DrawText 44 14 ("[ 2 ] ZORLUK DEGISTIR (Su an: " + $difficulty + ")") "Yellow"
    DrawText 44 17 ("[ 3 ] EFEKTLER (Su an: " + ($showEffects ? "ACIK" : "KAPALI") + ")") "Cyan"
    DrawText 44 20 "[ 4 ] TAM EKRAN AC / KAPAT (ALT + ENTER)" "White"
    DrawText 44 23 "[ 5 ] KAYDI SIMDI KAYDET (CMD_KAYET)" "Green"
    if ($fromGame) {
        DrawText 44 26 "[ 6 ] ANA MENUYE DON" "Yellow"
        DrawText 44 29 "[ 7 ] OYUNDAN CIK" "Red"
    } else {
        DrawText 44 26 "[ 6 ] OYUNDAN CIK" "Red"
    }
    DrawText 28 33 "KONTROLLER: A/D Yurume | W Zipla | F Yumruk | G Tekme | S: Savun | E: Ozel | Sol Tik Saldir" "Gray"
    DrawText 28 35 ("KAYIT YOLU: " + $savePath) "DarkGray"
}

function DrawGameStaticUI {
    try { [Console]::Clear() } catch {}
    DrawSceneFrame
    
    $isBoss = $level % 5 -eq 0
    $enemyTitle = if ($isBoss) { "BOSS (LVL " + $level + "/50)" } else { "RAKIP (LVL " + $level + "/50)" }
    $enemyColor = if ($isBoss) { "Magenta" } else { "Red" }
    $banner = if ($isBoss) { "XSX ASCII FIGHTER - BOSS LEVEL " + $level + " / 50" } else { "XSX ASCII FIGHTER - LEVEL " + $level + " / 50" }
    
    DrawText 4 1 "=================================================================" "Green"
    DrawText 46 2 $banner ($enemyColor)
    DrawText 4 3 "=================================================================" "Green"
    DrawText 4 5 ("PLAYER 1 (LVL " + $level + "/50 | SKOR: " + $wins + ")") "Green"
    DrawText 98 5 $enemyTitle $enemyColor
    DrawText 2 10 ("=" * 132) "DarkGray"
    DrawText 2 32 ("-" * 132) "DarkGray"
    
    DrawButton 2   "A SOL"
    DrawButton 15  "D SAG"
    DrawButton 28  "W ZIPLA"
    DrawButton 43  "F YUMRUK"
    DrawButton 58  "G TEKME"
    DrawButton 73  "S SAVUN"
    DrawButton 87  "E OZEL"
    DrawButton 101 "ESC AYAR"
    DrawButton 116 "Q MENU"
    
    DrawText 4 39 ("Genis Arena (136x42) | Kayit: CMD_KAYET | ESC: Ayarlar/Cikis | W: Zipla | A/D: Yurume | F/G/E: Vur | S: Savun") "Gray"
}

function DrawGame {
    $now = [datetime]::UtcNow
    $isJumping = ($now -lt $jumpUntil)
    $jumpFlag = if ($isJumping) { 1 } else { 0 }
    
    $act1 = if ($now -lt $p1ActionUntil) { $p1Action } else { "NONE" }
    $act2 = if ($now -lt $p2ActionUntil) { $p2Action } else { "NONE" }
    $guardFlag = if ($now -lt $guardUntil) { 1 } else { 0 }
    
    $effFlag = 0
    $effTxt = ""
    if ($showEffects -and $now -lt $effectUntil -and $effectText -ne "") {
        $effFlag = 1
        $effTxt = $effectText
    }
    
    $isBoss = $level % 5 -eq 0
    $enemyColor = if ($isBoss) { "Magenta" } else { "Red" }
    
    $frameKey = "$screen|$level|$p1|$p2|$p1WalkStep|$p2WalkStep|$jumpFlag|$act1|$act2|$guardFlag|$effFlag|$effTxt|$hp1|$hp2|$energy|$enemyEnergy|$combo|$message|$($Console::WindowWidth)|$($Console::WindowHeight)"
    if ($frameKey -eq $lastFrameKey) { return }
    $lastFrameKey = $frameKey
    
    if ($lastScreen -ne "GAME") {
        DrawGameStaticUI
        $lastScreen = "GAME"
    }
    
    DrawText 4 6 ("CAN: " + $hp1 + "/" + $maxHp1).PadRight(30) "Green"
    DrawText 98 6 ("CAN: " + $hp2 + "/" + $maxHp2).PadRight(30) $enemyColor
    DrawText 4 7 (DrawBar $hp1 $maxHp1) "Green"
    DrawText 98 7 (DrawBar $hp2 $maxHp2) $enemyColor
    DrawText 4 8 ("ENERJI: " + $energy + " | KOMBO: " + $combo + " | " + $difficulty).PadRight(36) "Cyan"
    DrawText 98 8 ("ENERJI: " + $enemyEnergy).PadRight(30) "Cyan"
    DrawText 4 34 ($message).PadRight(126) "Yellow"
    
    # Karakterleri temizle ve ciz
    $prevP1X = $p1
    $prevP2X = $p2
    $groundY = 32
    
    # Fighter 1 (Player)
    [void](DrawFighter $p1 $groundY $false "Green" $isBoss $isJumping $act1 ($guardFlag -eq 1) $p1WalkStep)
    # Fighter 2 (Enemy)
    [void](DrawFighter $p2 $groundY $true $enemyColor $isBoss $false $act2 $false $p2WalkStep)
    
    $prevP1X = $p1
    $prevP2X = $p2
    
    DrawEffect $effectTxt $effectColor
}

function PlayerAction($key) {
    if ($screen -ne "GAME") { return }
    
    switch ($key) {
        65 { # A tusu - sola hareket
            $p1 = [Math]::Max(3, $p1-6)
            $p1WalkStep = ($p1WalkStep + 1) % 2
            $message = "SOLA HAREKET!"
        }
        68 { # D tusu - saga hareket
            $p1 = [Math]::Min(108, $p1+6)
            $p1WalkStep = ($p1WalkStep + 1) % 2
            $message = "SAGA HAREKET!"
        }
        87 { # W tusu - zipla
            $jumpUntil = [datetime]::UtcNow.AddMilliseconds(750)
            $message = "ZIPLAMA! HAVADA!"
            SetEffect "^^ ZIPLA ^^" "Cyan" 280
        }
        70 { # F tusu - yumruk
            if ($energy -ge 10) {
                $p1Action = "PUNCH"
                $p1ActionUntil = [datetime]::UtcNow.AddMilliseconds(260)
                $distance = [Math]::Abs($p2-$p1)
                if ($distance -le 28) {
                    $damage = [Random]::MinMax(10, 19)
                    $hp2 = [Math]::Max(0, $hp2-$damage)
                    $combo++
                    $message = "YUMRUK ISABET ETTI! HASAR: $damage"
                    SetEffect "* YUMRUK -$damage *" "Yellow" 300
                } else {
                    $combo = 0
                    $message = "YUMRUK ISKALADI! YAKLAS!"
                    SetEffect ". iska ." "DarkGray" 220
                }
                $energy = [Math]::Min(100, $energy+8)
            }
        }
        71 { # G tusu - tekme
            if ($energy -ge 15) {
                $p1Action = "KICK"
                $p1ActionUntil = [datetime]::UtcNow.AddMilliseconds(280)
                $distance = [Math]::Abs($p2-$p1)
                if ($distance -le 34) {
                    $damage = [Random]::MinMax(15, 26)
                    $hp2 = [Math]::Max(0, $hp2-$damage)
                    $combo++
                    $message = "TEKME ISABET ETTI! HASAR: $damage"
                    SetEffect "** TEKME -$damage **" "Red" 320
                } else {
                    $combo = 0
                    $message = "TEKME ISKALADI!"
                    SetEffect ". iska ." "DarkGray" 220
                }
                $energy = [Math]::Min(100, $energy+10)
            }
        }
        69 { # E tusu - ozel saldiri
            if ($energy -ge 25) {
                $p1Action = "SPECIAL"
                $p1ActionUntil = [datetime]::UtcNow.AddMilliseconds(340)
                $energy -= 25
                $distance = [Math]::Abs($p2-$p1)
                if ($distance -le 52) {
                    $damage = 36
                    $hp2 = [Math]::Max(0, $hp2-$damage)
                    $combo++
                    $message = "!!! OZEL SALDIRI ISABET (-$damage) !!!"
                    SetEffect ">>> OZEL -$damage <<<" "Cyan" 420
                } else {
                    $combo = 0
                    $message = "OZEL SALDIRI ISKALADI!"
                    SetEffect "~ iska ~" "DarkGray" 260
                }
            } else {
                $message = "ENERJI YETERSIZ! (25 ENERJI GEREK)"
            }
        }
        27 { # ESC - menuya don
            $lastFrameKey = ""
            $lastScreen = ""
            $screen = "PAUSE"
        }
        81 { # Q tusu - cikis ve kaydet
            [void](SaveGame)
            $lastFrameKey = ""
            $lastScreen = ""
            $screen = "MENU"
        }
    }
}

function EnemyTurn {
    if ($hp1 -le 0 -or $hp2 -le 0) { return }
    $now = [datetime]::UtcNow
    $aiDelay = GetEnemyAIDelayMs $level
    if (($now-$lastAI).TotalMilliseconds -lt $aiDelay) { return }
    $lastAI = $now
    $isBoss = $level % 5 -eq 0
    $enemyEnergy = [Math]::Min(100, $enemyEnergy + (2 + [int]($level / 3)))
    $distance = [Math]::Abs($p2-$p1)
    $step = [Math]::Min(10, 3 + [int](($level - 1) / 4))
    $dmgScale = GetEnemyDamageScale $level
    
    if ($distance -gt 26) {
        if ($p2 -gt $p1) { $p2 = [Math]::Max($p1+14, $p2-$step) }
        else { $p2 = [Math]::Min($p1-14, $p2+$step) }
        $p2WalkStep = ($p2WalkStep + 1) % 2
        $message = if ($isBoss) { "BOSS YAKLASIYOR!" } else { "LVL $level/50 RAKIP YAKLASIYOR!" }
    } else {
        $move = [Random]::MinMax(1, 6)
        
        if ($move -eq 1) {
            $p2Action = "PUNCH"
            $baseDmg = 10
            $message = if ($isBoss) { "BOSS YUMRUK ATTI!" } else { "RAKIP YUMRUK ATTI!" }
            SetEffect "! DARBE !" "Red" 280
        } elseif ($move -eq 2) {
            $p2Action = "KICK"
            $baseDmg = 15
            $message = if ($isBoss) { "BOSS TEKME ATTI!" } else { "RAKIP TEKME ATTI!" }
            SetEffect "!! TEKME !!" "Red" 300
        } elseif ($move -ge 3 -and $enemyEnergy -ge 25) {
            $p2Action = "SPECIAL"
            $baseDmg = 24
            $enemyEnergy -= 25
            $message = if ($isBoss) { "BOSS ULTRA OZEL SALDIRI YAPTI!" } else { "RAKIP OZEL SALDIRI YAPTI!" }
            SetEffect "### BOSS NOVA ###" "Magenta" 420
        } else {
            $p2Action = "PUNCH"
            $baseDmg = 7
            $message = if ($isBoss) { "BOSS SALDIRDI!" } else { "RAKIP SALDIRDI!" }
            SetEffect "* VURUS *" "Yellow" 240
        }
        
        if ($now -lt $jumpUntil -and $move -le 2) {
            $message += " ZIPLAYARAK SAVUSTURUDUN!"
            SetEffect "^ SAVUSTURULDU ^" "Green" 300
            return
        }
        
        $damage = [Math]::Max(1, [int][Math]::Round($baseDmg * $dmgScale))
        
        if ($now -lt $guardUntil) {
            $damage = [Math]::Max(1, [int]($damage/3))
            $message += " SAVUNMA HASARI AZALTTI!"
            SetEffect "[ BLOKLANDI ]" "Blue" 300
        }
        
        $hp1 = [Math]::Max(0, $hp1-$damage)
    }
}

function HandlePauseInput($key, $fromGame) {
    if ($fromGame) {
        switch ($key) {
            27 { $lastFrameKey = ""; $lastScreen = ""; $screen = "GAME" }
            49 { $lastFrameKey = ""; $lastScreen = ""; $screen = "GAME" }
            50 { CycleDifficulty }
            51 { $showEffects = -not $showEffects; [void](SaveGame); $lastFrameKey = "" }
            52 { # Alt+Enter tam ekran
                try { [Console]::SetWindowSize(136, 42) } catch {}
            }
            53 { [void](SaveGame); $lastFrameKey = "" }
            54 { $lastFrameKey = ""; $lastScreen = ""; $screen = "MENU" }
            55 { $lastFrameKey = ""; $lastScreen = ""; $running = $false }
        }
    } else {
        switch ($key) {
            27 { $lastFrameKey = ""; $lastScreen = ""; $screen = "MENU" }
            49 { $lastFrameKey = ""; $lastScreen = ""; $screen = "MENU" }
            50 { CycleDifficulty }
            51 { $showEffects = -not $showEffects; [void](SaveGame); $lastFrameKey = "" }
            52 { try { [Console]::SetWindowSize(136, 42) } catch {} }
            53 { $lastFrameKey = "" }
            54 { [void](SaveGame); $running = $false }
        }
    }
}

# Ana loop
try {
    [running] = $true
    
    # Menü döngüsü
    while ($running -and $screen -ne "EXIT") {
        if $screen -eq "MENU" {
            DrawMenu
            # Klavy girişi - basit olarak wait
            Start-Sleep -Milliseconds 100
            # Basit klavye kontrolu (Console ReadKey)
            if ($host.UI.RawUI.KeyAvailable) {
                $key = $host.UI.RawUI.ReadKey().Key
                switch ($key) {
                    '1' { ResetGame $false }
                    '2' { ResetGame $true }
                    '3' { $showEffects = -not $showEffects; [void](SaveGame) }
                    '4' { $running = $false }
                }
            }
        } elseif $screen -eq "PAUSE" {
            DrawPauseOrSettings "OYUN DURAKLATILDI (ESC MENUSU)" $true
            Start-Sleep -Milliseconds 100
        } elseif $screen -eq "GAME" {
            EnemyTurn
            DrawGame
            
            if $hp2 -le 0 {
                $wins++
                if $level -lt $maxLevel { $level++ }
                [void](SaveGame)
                $lastFrameKey = ""
                $lastScreen = ""
                $screen = "RESULT"
                $message = "KAZANDIN! KAYIT GUNCELLENDI -> LEVEL $level/50"
            } elseif $hp1 -le 0 {
                $losses++
                [void](SaveGame)
                $lastFrameKey = ""
                $lastScreen = ""
                $screen = "RESULT"
                $message = "LEVEL $level/50'DE YENILDIN! KALDIGINDAN DEVAM ET!"
            }
        } elseif $screen -eq "RESULT" {
            DrawSceneFrame
            DrawText 54 8 "MAC SONUCU (CMD_KAYET)" "Yellow"
            DrawText 38 12 $message "Cyan"
            if $hp2 -le 0 {
                DrawText 38 17 ("1 - SONRAKI MACA GEC (LEVEL $level/50)") "Green"
            } else {
                DrawText 38 17 ("1 - KALDIGIM LEVELDEN TEKRAR DENE (LEVEL $level/50)") "Green"
            }
            DrawText 38 20 "2 - ANA MENU" "White"
            DrawText 38 23 "3 - KAYDET VE CIKIS" "Red"
            DrawText 38 27 "FAREYLE SEC VEYA KLAVYE 1 / 2 / 3 TUSUNA BAS" "Yellow"
        }
        
        # Klavyeden gelen olaylar
        if $host.UI.RawUI.KeyAvailable {
            $key = $host.UI.RawUI.ReadKey().Key
            $vk = 0
            switch $key {
                '1' { $vk = 49 }
                '2' { $vk = 50 }
                '3' { $vk = 51 }
                '4' { $vk = 52 }
                '5' { $vk = 53 }
                '6' { $vk = 54 }
                '7' { $vk = 55 }
                '1' { $vk = 49 } # Tekrar
                '2' { $vk = 50 }
                '3' { $vk = 51 }
            }
            HandlePauseInput $vk $true
        }
        
        Start-Sleep -Milliseconds 35
    }
} catch {
    Write-Host "Oyun hatasi: $_" -ForegroundColor Red
    Start-Sleep -Milliseconds 2000
}

# Kaydet ve cikis
[void](SaveGame)
try { [Console]::CursorVisible = $true } catch {}
try { [Console]::ResetColor() } catch {}
Write-Host "XSX ASCII FIGHTER KAPATILDI. KAYIT: $savePath" -ForegroundColor Cyan