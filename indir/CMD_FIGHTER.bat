@echo off
chcp 65001 >nul
setlocal EnableExtensions
title XSX ASCII FIGHTER - 50 LEVEL ARENA

set "PSFILE=%TEMP%\XSX_FIGHTER_50LVL_%RANDOM%.ps1"

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "$raw = Get-Content -LiteralPath '%~f0'; $idx = [Array]::IndexOf($raw, '# POWERSHELL_PAYLOAD'); if ($idx -lt 0) { exit 2 }; $raw[($idx+1)..($raw.Length-1)] | Set-Content -LiteralPath '%PSFILE%' -Encoding UTF8"

set "PREP_ERR=%ERRORLEVEL%"
if "%PREP_ERR%"=="2" (
 echo OYUN MOTORU BULUNAMADI!
 pause
 exit /b
)
if not "%PREP_ERR%"=="0" (
 echo MOTOR HAZIRLANIRKEN HATA OLUSTU!
 pause
 exit /b
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%PSFILE%"

set "RESULT=%ERRORLEVEL%"
del "%PSFILE%" >nul 2>&1

if not "%RESULT%"=="0" (
 echo.
 echo OYUN HATASI! CMD PENCERESI KAPANMADI.
 pause
)

exit /b

# POWERSHELL_PAYLOAD
$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[StructLayout(LayoutKind.Sequential)]
public struct XCOORD {
    public short X;
    public short Y;
}

[StructLayout(LayoutKind.Sequential)]
public struct XKEY {
    public int Down;
    public ushort Repeat;
    public ushort VK;
    public ushort Scan;
    public char Character;
    public uint Control;
}

[StructLayout(LayoutKind.Sequential)]
public struct XMOUSE {
    public XCOORD Pos;
    public uint Buttons;
    public uint Control;
    public uint Flags;
}

[StructLayout(LayoutKind.Explicit, Size=20)]
public struct XINPUT {
    [FieldOffset(0)] public ushort Type;
    [FieldOffset(4)] public XKEY Key;
    [FieldOffset(4)] public XMOUSE Mouse;
}

public static class XInputReader {
    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern IntPtr GetStdHandle(int n);

    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern bool GetConsoleMode(IntPtr h, out uint mode);

    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern bool SetConsoleMode(IntPtr h, uint mode);

    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern bool PeekConsoleInput(
        IntPtr h, [Out] XINPUT[] data, uint length, out uint read);

    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern bool ReadConsoleInput(
        IntPtr h, [Out] XINPUT[] data, uint length, out uint read);

    [DllImport("user32.dll")]
    public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    public static void ToggleFullScreen() {
        const byte VK_MENU = 0x12;
        const byte VK_RETURN = 0x0D;
        const uint KEYEVENTF_KEYUP = 0x0002;

        keybd_event(VK_MENU, 0, 0, UIntPtr.Zero);
        keybd_event(VK_RETURN, 0, 0, UIntPtr.Zero);
        keybd_event(VK_RETURN, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(VK_MENU, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    public static string[] Poll(IntPtr handle) {
        XINPUT[] data = new XINPUT[32];
        uint count = 0;

        if (!PeekConsoleInput(handle, data, 32, out count))
            return new string[0];

        if (count == 0)
            return new string[0];

        if (!ReadConsoleInput(handle, data, count, out count))
            return new string[0];

        string[] output = new string[count];

        for (int i = 0; i < count; i++) {
            if (data[i].Type == 1) {
                output[i] = "K|" +
                    data[i].Key.Down + "|" +
                    data[i].Key.VK;
            }
            else if (data[i].Type == 2) {
                output[i] = "M|" +
                    data[i].Mouse.Pos.X + "|" +
                    data[i].Mouse.Pos.Y + "|" +
                    data[i].Mouse.Buttons + "|" +
                    data[i].Mouse.Flags;
            }
            else {
                output[i] = "";
            }
        }

        return output;
    }
}
'@

$handle = [XInputReader]::GetStdHandle(-10)
$oldMode = [uint32]0

if (-not [XInputReader]::GetConsoleMode($handle,[ref]$oldMode)) {
    throw "CMD giris sistemi baslatilamadi."
}

$newMode = ($oldMode -bor 0x10 -bor 0x80) -band (-bnot 0x40) -band (-bnot 0x02) -band (-bnot 0x04)

[void][XInputReader]::SetConsoleMode($handle,$newMode)

$script:running = $true
$script:screen = "MENU"
$script:sceneW = 136
$script:sceneH = 42
$script:maxLevel = 50
$script:lastFrameKey = ""
$script:lastScreen = ""
$script:prevP1X = 16
$script:prevP2X = 104

# Kayit dosyasi yolu: CMD_KAYET
$saveDir = Join-Path $env:LOCALAPPDATA "XSX_ASCII_FIGHTER"
if (-not (Test-Path -LiteralPath $saveDir)) {
    New-Item -ItemType Directory -Path $saveDir -Force | Out-Null
}
$script:savePath = Join-Path $saveDir "CMD_KAYET"

$script:level = 1
$script:wins = 0
$script:losses = 0
$script:difficulty = "NORMAL" # KOLAY / NORMAL / ZOR
$script:showEffects = $true
$script:p1 = 16
$script:p2 = 104
$script:p1WalkStep = 0
$script:p2WalkStep = 0
$script:p1Action = "NONE"
$script:p1ActionUntil = [DateTime]::MinValue
$script:p2Action = "NONE"
$script:p2ActionUntil = [DateTime]::MinValue
$script:maxHp1 = 120
$script:hp1 = 120
$script:maxHp2 = 100
$script:hp2 = 100
$script:energy = 65
$script:enemyEnergy = 50
$script:combo = 0
$script:message = "50 LEVEL ARENA HAZIR! KALDIGINDAN DEVAM EDEBILIRSIN."
$script:jumpUntil = [DateTime]::MinValue
$script:lastAI = [DateTime]::UtcNow
$script:guardUntil = [DateTime]::MinValue
$script:lastAttack = [DateTime]::MinValue
$script:effectText = ""
$script:effectColor = "Yellow"
$script:effectUntil = [DateTime]::MinValue

function SaveGame {
    try {
        $lvlSafe = [Math]::Max(1, [Math]::Min($script:maxLevel, [int]$script:level))
        $lines = @(
            "LEVEL=$lvlSafe"
            "WINS=$($script:wins)"
            "LOSSES=$($script:losses)"
            "DIFFICULTY=$($script:difficulty)"
            "EFFECTS=$(if ($script:showEffects) { 1 } else { 0 })"
            "HP1=$($script:hp1)"
        )
        Set-Content -LiteralPath $script:savePath -Value $lines -Encoding UTF8
        return $true
    } catch {
        return $false
    }
}

function LoadGame {
    if (-not (Test-Path -LiteralPath $script:savePath)) { return $false }
    try {
        $content = Get-Content -LiteralPath $script:savePath -ErrorAction Stop
        foreach ($line in $content) {
            if ($line -match "^LEVEL=(\d+)$") {
                $script:level = [Math]::Max(1, [Math]::Min($script:maxLevel, [int]$matches[1]))
            } elseif ($line -match "^WINS=(\d+)$") {
                $script:wins = [Math]::Max(0, [int]$matches[1])
            } elseif ($line -match "^LOSSES=(\d+)$") {
                $script:losses = [Math]::Max(0, [int]$matches[1])
            } elseif ($line -match "^DIFFICULTY=(KOLAY|NORMAL|ZOR)$") {
                $script:difficulty = $matches[1]
            } elseif ($line -match "^EFFECTS=(0|1)$") {
                $script:showEffects = ($matches[1] -eq "1")
            } elseif ($line -match "^HP1=(\d+)$") {
                $loadedHp = [int]$matches[1]
                if ($loadedHp -gt 0) {
                    $script:hp1 = [Math]::Min($script:maxHp1, $loadedHp)
                }
            }
        }
        return $true
    } catch {
        return $false
    }
}

function GetWinW {
    try {
        $w = [Console]::WindowWidth
        $bw = [Console]::BufferWidth
        if ($bw -gt 0 -and $w -gt $bw) { $w = $bw }
        return [Math]::Max(20, $w)
    } catch {
        return 136
    }
}

function GetWinH {
    try {
        $h = [Console]::WindowHeight
        $bh = [Console]::BufferHeight
        if ($bh -gt 0 -and $h -gt $bh) { $h = $bh }
        return [Math]::Max(15, $h)
    } catch {
        return 42
    }
}

function GetOffsetX {
    $winW = GetWinW
    return [Math]::Max(0, [int][Math]::Floor(($winW - $script:sceneW) / 2))
}

function GetOffsetY {
    $winH = GetWinH
    return [Math]::Max(0, [int][Math]::Floor(($winH - $script:sceneH) / 2))
}

function DrawText($localX,$localY,$text,$color="Gray") {
    $winW = GetWinW
    $winH = GetWinH

    if ($localX -lt 0 -or $localY -lt 0 -or $localY -ge $script:sceneH) { return }

    $absX = (GetOffsetX) + $localX
    $absY = (GetOffsetY) + $localY

    if ($absX -lt 0 -or $absY -lt 0 -or $absY -ge $winH -or $absX -ge $winW) { return }

    $maxSceneLen = $script:sceneW - $localX
    $maxWinLen = $winW - $absX
    $maxLen = [Math]::Min($maxSceneLen, $maxWinLen)

    if ($maxLen -le 0) { return }
    if ($text.Length -gt $maxLen) {
        $text = $text.Substring(0, $maxLen)
    }

    try {
        [Console]::ForegroundColor = $color
        [Console]::SetCursorPosition($absX,$absY)
        [Console]::Write($text)
    } catch {
    }
}

function ClearArea($localX,$localY,$width,$height) {
    $blank = " " * [Math]::Max(1, $width)
    for ($r = 0; $r -lt $height; $r++) {
        $yy = $localY + $r
        if ($yy -ge 11 -and $yy -le 31) {
            DrawText $localX $yy $blank "Black"
        }
    }
}

function DrawBar($value,$maxValue=100) {
    if ($maxValue -le 0) { $maxValue = 100 }
    $ratio = [Math]::Max(0.0,[Math]::Min(1.0,([double]$value / [double]$maxValue)))
    $full = [int][Math]::Round($ratio * 28)
    return ("#" * $full) + ("." * (28-$full))
}

function IsBossLevel($lvl) {
    return ($lvl % 5 -eq 0)
}

function DrawFighter($x,$groundY,$flip,$color,$isBoss,$isJumping,$actionState,$isGuarding,$walkStep=0) {
    $legStep = if ($walkStep -eq 0) { "     ..     ..    " } else { "   ..         ..  " }

    if ($isBoss) {
        $sprite = @(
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
            "     /       \\    ",
            $legStep
        )
    } else {
        $sprite = @(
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
            $legStep
        )
    }

    $jumpOffset = if ($isJumping) { 5 } else { 0 }
    $startY = [Math]::Max(12, $groundY - $sprite.Length - $jumpOffset)
    $drawX = [Math]::Max(3, [Math]::Min(112, $x))

    if ($isJumping) {
        DrawText ($drawX + 4) ($groundY - 1) "==========" "DarkGray"
    }

    foreach ($i in 0..($sprite.Length - 1)) {
        $targetY = $startY + $i
        if ($targetY -ge 32) { break }

        $line = $sprite[$i]
        if ($flip) {
            $chars = $line.ToCharArray()
            [Array]::Reverse($chars)
            $line = -join $chars
        }

        DrawText $drawX $targetY $line $color
    }

    $midRow = [Math]::Min(31, $startY + 5)
    $lowRow = [Math]::Min(31, $startY + 9)

    if (-not $flip) {
        if ($actionState -eq "PUNCH") {
            DrawText ($drawX + 18) $midRow "=====> (O)" "Yellow"
        } elseif ($actionState -eq "KICK") {
            DrawText ($drawX + 18) $lowRow "=====>/" "Red"
        } elseif ($actionState -eq "SPECIAL") {
            DrawText ($drawX + 18) $midRow ">>>====> ***" "Cyan"
        }
        if ($isGuarding) {
            DrawText ($drawX + 19) ([Math]::Max(11, $midRow - 1)) "[|]" "Blue"
            DrawText ($drawX + 19) $midRow "[|]" "Blue"
            DrawText ($drawX + 19) ([Math]::Min(31, $midRow + 1)) "[|]" "Blue"
        }
    } else {
        if ($actionState -eq "PUNCH") {
            DrawText ([Math]::Max(3, $drawX - 10)) $midRow "(O) <=====" "Yellow"
        } elseif ($actionState -eq "KICK") {
            DrawText ([Math]::Max(3, $drawX - 8)) $lowRow "\\<=====" "Magenta"
        } elseif ($actionState -eq "SPECIAL") {
            DrawText ([Math]::Max(3, $drawX - 13)) $midRow "*** <====<<<" "Magenta"
        }
        if ($isGuarding) {
            DrawText ([Math]::Max(3, $drawX - 4)) ([Math]::Max(11, $midRow - 1)) "[|]" "Blue"
            DrawText ([Math]::Max(3, $drawX - 4)) $midRow "[|]" "Blue"
            DrawText ([Math]::Max(3, $drawX - 4)) ([Math]::Min(31, $midRow + 1)) "[|]" "Blue"
        }
    }

    return $startY
}

function DrawEffect($text,$color) {
    if (-not $script:showEffects) { return }
    if ([DateTime]::UtcNow -lt $script:effectUntil -and $text -ne "") {
        $midX = [Math]::Max(6, [Math]::Min(108, [int][Math]::Floor(($script:p1 + $script:p2) / 2) - 4))
        DrawText $midX 12 $text $color
    }
}

function SetEffect($text,$color="Yellow",$durationMs=300) {
    $script:effectText = $text
    $script:effectColor = $color
    $script:effectUntil = [DateTime]::UtcNow.AddMilliseconds($durationMs)
}

function SetP1Action($act,$durationMs=250) {
    $script:p1Action = $act
    $script:p1ActionUntil = [DateTime]::UtcNow.AddMilliseconds($durationMs)
}

function SetP2Action($act,$durationMs=270) {
    $script:p2Action = $act
    $script:p2ActionUntil = [DateTime]::UtcNow.AddMilliseconds($durationMs)
}

function DrawButton($x,$text) {
    DrawText $x 37 ("[ " + $text + " ]") "Yellow"
}

function DrawSceneFrame {
    $topLine = "+" + ("=" * ($script:sceneW - 2)) + "+"
    $botLine = "+" + ("=" * ($script:sceneW - 2)) + "+"
    DrawText 0 0 $topLine "Cyan"
    DrawText 0 ($script:sceneH - 1) $botLine "Cyan"
    for ($row = 1; $row -lt ($script:sceneH - 1); $row++) {
        DrawText 0 $row "|" "DarkCyan"
        DrawText ($script:sceneW - 1) $row "|" "DarkCyan"
    }
}

function DrawMenu {
    DrawSceneFrame
    DrawText 36 4  "################################################################" "Green"
    DrawText 46 6  "XSX ASCII FIGHTER - 50 LEVEL GENIS ARENA" "Cyan"
    DrawText 50 8  "DOT & BOSS WARRIORS (CMD_KAYET)" "Yellow"
    DrawText 36 10 "################################################################" "Green"

    DrawText 46 14 ("[ 1 ] KALDIGIM YERDEN DEVAM ET (LEVEL " + $script:level + "/50)") "Green"
    DrawText 46 17 "[ 2 ] YENI OYUN BASLAT (LEVEL 1)" "White"
    DrawText 46 20 "[ 3 ] AYARLAR VE KONTROLLER" "Cyan"
    DrawText 46 23 "[ 4 ] CIKIS" "Red"

    DrawText 34 28 "Kayit Dosyasi: CMD_KAYET (Otomatik kaydedilir, kaldigin levelden devam eder)" "Yellow"
    DrawText 34 30 "Oyun Icinde ESC: Duraklat / Ayarlar / Ana Menu / Cikis" "Cyan"
    DrawText 34 32 "W: Zipla | A/D: Yurume | F: Yumruk | G: Tekme | S: Savun | E: Ozel" "Gray"
    DrawText 34 35 ("Galibiyet: " + $script:wins + "  |  Yenilgi: " + $script:losses + "  |  Zorluk: " + $script:difficulty + "  |  Hedef: 50 Level") "Green"
}

function DrawPauseOrSettings($titleText,$fromGame=$true) {
    DrawSceneFrame
    DrawText 36 3 "================================================================" "Yellow"
    DrawText 52 5 $titleText "Cyan"
    DrawText 36 7 "================================================================" "Yellow"

    if ($fromGame) {
        DrawText 44 11 "[ 1 ] OYUNA DEVAM ET (ESC / 1)" "Green"
    } else {
        DrawText 44 11 "[ 1 ] ANA MENUYE DON (ESC / 1)" "Green"
    }
    DrawText 44 14 ("[ 2 ] ZORLUK DEGISTIR (Su an: " + $script:difficulty + ")") "Yellow"
    DrawText 44 17 ("[ 3 ] EFEKTLER (Su an: " + $(if ($script:showEffects) { "ACIK" } else { "KAPALI" }) + ")") "Cyan"
    DrawText 44 20 "[ 4 ] TAM EKRAN AC / KAPAT (ALT + ENTER)" "White"
    DrawText 44 23 "[ 5 ] KAYDI SIMDI KAYDET (CMD_KAYET)" "Green"
    if ($fromGame) {
        DrawText 44 26 "[ 6 ] ANA MENUYE DON" "Yellow"
        DrawText 44 29 "[ 7 ] OYUNDAN CIK" "Red"
    } else {
        DrawText 44 26 "[ 6 ] OYUNDAN CIK" "Red"
    }

    DrawText 28 33 "KONTROLLER: A/D Yurume | W Zipla | F Yumruk | G Tekme | S/Sag Tik Savun | E Ozel | Sol Tik Saldir" "Gray"
    DrawText 28 35 ("KAYIT YOLU: " + $script:savePath) "DarkGray"
}

$script:difficulty = "NORMAL"
$script:showEffects = $true
$script:level = 1
$script:p1 = 16
$script:p2 = 104
$script:p1WalkStep = 0
$script:p2WalkStep = 0
$script:p1Action = "NONE"
$script:p1ActionUntil = [DateTime]::MinValue
$script:p2Action = "NONE"
$script:p2ActionUntil = [DateTime]::MinValue
$script:maxHp1 = 120
$script:hp1 = 120
$script:maxHp2 = 100
$script:hp2 = 100
$script:energy = 65
$script:enemyEnergy = 50
$script:combo = 0
$script:message = "50 LEVEL ARENA HAZIR!"
$script:jumpUntil = [DateTime]::MinValue
$script:lastAI = [DateTime]::UtcNow
$script:guardUntil = [DateTime]::MinValue
$script:lastAttack = [DateTime]::MinValue
$script:effectText = ""
$script:effectColor = "Yellow"
$script:effectUntil = [DateTime]::MinValue
$script:wins = 0
$script:losses = 0

# Baslangicta kayitli CMD_KAYET dosyasini yukle
[void](LoadGame)

function GetDifficultyMultiplier {
    switch ($script:difficulty) {
        "KOLAY"  { return 0.78 }
        "ZOR"    { return 1.28 }
        default  { return 1.00 }
    }
}

function GetEnemyMaxHp($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($script:maxLevel, $lvl))
    $base = 100 + (($lvlClamped - 1) * 28)
    if (IsBossLevel $lvlClamped) {
        return [int][Math]::Round($base * 1.65)
    }
    return $base
}

function GetEnemyAIDelayMs($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($script:maxLevel, $lvl))
    $delay = [Math]::Max(160, 580 - (($lvlClamped - 1) * 9))
    if (IsBossLevel $lvlClamped) {
        return [Math]::Max(135, $delay - 25)
    }
    if ($script:difficulty -eq "KOLAY") { $delay = [int]($delay * 1.2) }
    elseif ($script:difficulty -eq "ZOR") { $delay = [int]($delay * 0.85) }
    return $delay
}

function GetEnemyDamageScale($lvl) {
    $lvlClamped = [Math]::Max(1, [Math]::Min($script:maxLevel, $lvl))
    $scale = (1.0 + (($lvlClamped - 1) * 0.08)) * (GetDifficultyMultiplier)
    if (IsBossLevel $lvlClamped) {
        return $scale + 0.30
    }
    return $scale
}

function ResetGame($restartFromLevel1=$false) {
    if ($restartFromLevel1) {
        $script:level = 1
        $script:hp1 = $script:maxHp1
        $script:combo = 0
    } else {
        $script:level = [Math]::Max(1, [Math]::Min($script:maxLevel, $script:level))
        if ($script:hp1 -le 0) {
            $script:hp1 = $script:maxHp1
        } else {
            $script:hp1 = [Math]::Min($script:maxHp1, $script:hp1 + 40)
        }
    }

    $script:maxHp2 = GetEnemyMaxHp $script:level
    $script:hp2 = $script:maxHp2
    $script:p1 = 16
    $script:p2 = 104
    $script:prevP1X = 16
    $script:prevP2X = 104
    $script:p1WalkStep = 0
    $script:p2WalkStep = 0
    $script:p1Action = "NONE"
    $script:p1ActionUntil = [DateTime]::MinValue
    $script:p2Action = "NONE"
    $script:p2ActionUntil = [DateTime]::MinValue
    $script:energy = 65
    $script:enemyEnergy = 40 + [Math]::Min(55, ($script:level * 2))
    $script:effectText = ""
    $script:effectUntil = [DateTime]::MinValue

    if (IsBossLevel $script:level) {
        $script:message = "BOSS LEVEL " + $script:level + "/50! DEV RAKIP SAHNEDE!"
        SetEffect "=== BOSS LEVEL ===" "Magenta" 750
    } else {
        $script:message = "LEVEL " + $script:level + "/50 BASLADI! ESC: AYARLAR/MENU"
    }

    [void](SaveGame)

    $script:jumpUntil = [DateTime]::MinValue
    $script:lastAI = [DateTime]::UtcNow
    $script:guardUntil = [DateTime]::MinValue
    $script:lastAttack = [DateTime]::MinValue
    $script:lastFrameKey = ""
    $script:lastScreen = ""
    $script:screen = "GAME"
}

function DrawGameStaticUI {
    try { [Console]::Clear() } catch {}
    DrawSceneFrame

    $isBoss = IsBossLevel $script:level
    $enemyTitle = if ($isBoss) { "BOSS (LVL " + $script:level + "/50)" } else { "RAKIP (LVL " + $script:level + "/50)" }
    $enemyColor = if ($isBoss) { "Magenta" } else { "Red" }
    $banner = if ($isBoss) { "XSX ASCII FIGHTER - BOSS LEVEL " + $script:level + " / 50" } else { "XSX ASCII FIGHTER - LEVEL " + $script:level + " / 50" }

    DrawText 36 1 "=================================================================" "Green"
    DrawText 46 2 $banner $(if ($isBoss) { "Magenta" } else { "Cyan" })
    DrawText 36 3 "=================================================================" "Green"

    DrawText 4 5 ("PLAYER 1 (LVL " + $script:level + "/50 | SKOR: " + $script:wins + ")") "Green"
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

    DrawText 4 39 "Genis Arena (136x42) | Kayit: CMD_KAYET | ESC: Ayarlar/Cikis | W: Zipla | A/D: Yurume | F/G/E: Vur | S: Savun" "Gray"
}

function DrawGame {
    $now = [DateTime]::UtcNow
    $isJumping = ($now -lt $script:jumpUntil)
    $jumpFlag = if ($isJumping) { 1 } else { 0 }

    $act1 = if ($now -lt $script:p1ActionUntil) { $script:p1Action } else { "NONE" }
    $act2 = if ($now -lt $script:p2ActionUntil) { $script:p2Action } else { "NONE" }
    $guardFlag = if ($now -lt $script:guardUntil) { 1 } else { 0 }

    $effFlag = 0
    $effTxt = ""
    if ($script:showEffects -and $now -lt $script:effectUntil -and $script:effectText -ne "") {
        $effFlag = 1
        $effTxt = $script:effectText
    }

    $isBoss = IsBossLevel $script:level
    $enemyColor = if ($isBoss) { "Magenta" } else { "Red" }

    $frameKey = "$($script:screen)|$($script:level)|$($script:p1)|$($script:p2)|$($script:p1WalkStep)|$($script:p2WalkStep)|$jumpFlag|$act1|$act2|$guardFlag|$effFlag|$effTxt|$($script:hp1)|$($script:hp2)|$($script:energy)|$($script:enemyEnergy)|$($script:combo)|$($script:message)|$(GetWinW)|$(GetWinH)"
    if ($frameKey -eq $script:lastFrameKey) { return }
    $script:lastFrameKey = $frameKey

    if ($script:lastScreen -ne "GAME") {
        DrawGameStaticUI
        $script:lastScreen = "GAME"
    }

    DrawText 4 6 (("CAN: " + $script:hp1 + "/" + $script:maxHp1).PadRight(30)) "Green"
    DrawText 98 6 (("CAN: " + $script:hp2 + "/" + $script:maxHp2).PadRight(30)) $enemyColor

    DrawText 4 7 (DrawBar $script:hp1 $script:maxHp1) "Green"
    DrawText 98 7 (DrawBar $script:hp2 $script:maxHp2) $enemyColor

    DrawText 4 8 (("ENERJI: " + $script:energy + " | KOMBO: " + $script:combo + " | " + $script:difficulty).PadRight(36)) "Cyan"
    DrawText 98 8 (("ENERJI: " + $script:enemyEnergy).PadRight(30)) "Cyan"

    DrawText 4 34 (("DURUM: " + $script:message).PadRight(126)) "Yellow"

    ClearArea ([Math]::Max(1, $script:prevP1X - 4)) 11 42 21
    ClearArea ([Math]::Max(1, $script:prevP2X - 16)) 11 42 21
    ClearArea 5 11 120 2

    $groundY = 32
    [void](DrawFighter $script:p1 $groundY $false "Green" $false $isJumping $act1 ($guardFlag -eq 1) $script:p1WalkStep)
    [void](DrawFighter $script:p2 $groundY $true $enemyColor $isBoss $false $act2 $false $script:p2WalkStep)

    $script:prevP1X = $script:p1
    $script:prevP2X = $script:p2

    DrawEffect $effTxt $script:effectColor
}

function PlayerAction($key) {
    if ($script:screen -ne "GAME") { return }

    switch ($key) {
        65 {
            $script:p1 = [Math]::Max(3,$script:p1-6)
            $script:p1WalkStep = ($script:p1WalkStep + 1) % 2
            $script:message = "SOLA HAREKET!"
        }
        68 {
            $script:p1 = [Math]::Min(108,$script:p1+6)
            $script:p1WalkStep = ($script:p1WalkStep + 1) % 2
            $script:message = "SAGA HAREKET!"
        }
        87 {
            $script:jumpUntil = [DateTime]::UtcNow.AddMilliseconds(750)
            $script:message = "ZIPLAMA! HAVADA!"
            SetEffect "^^ ZIPLA ^^" "Cyan" 280
        }
        70 { Attack "PUNCH" }
        71 { Attack "KICK" }
        83 {
            $script:guardUntil = [DateTime]::UtcNow.AddMilliseconds(1150)
            $script:message = "SAVUNMA POZISYONU!"
            SetEffect "[ SAVUNMA ]" "Blue" 320
        }
        69 { Attack "SPECIAL" }
        27 {
            $script:lastFrameKey = ""
            $script:lastScreen = ""
            $script:screen = "PAUSE"
        }
        81 {
            [void](SaveGame)
            $script:lastFrameKey = ""
            $script:lastScreen = ""
            $script:screen = "MENU"
        }
    }
}

function Attack($type) {
    $now = [DateTime]::UtcNow
    if (($now-$script:lastAttack).TotalMilliseconds -lt 200) { return }
    $script:lastAttack = $now

    $distance = [Math]::Abs($script:p2-$script:p1)

    if ($type -eq "PUNCH") {
        SetP1Action "PUNCH" 260
        if ($distance -le 28) {
            $damage = Get-Random -Minimum 10 -Maximum 19
            $script:hp2 = [Math]::Max(0,$script:hp2-$damage)
            $script:combo++
            $script:message = "YUMRUK ISABET ETTI! HASAR: $damage"
            SetEffect "* YUMRUK -$damage *" "Yellow" 300
        } else {
            $script:combo = 0
            $script:message = "YUMRUK ISKALADI! YAKLAS!"
            SetEffect ". iska ." "DarkGray" 220
        }
        $script:energy = [Math]::Min(100,$script:energy+8)
    }

    if ($type -eq "KICK") {
        SetP1Action "KICK" 280
        if ($distance -le 34) {
            $damage = Get-Random -Minimum 15 -Maximum 26
            $script:hp2 = [Math]::Max(0,$script:hp2-$damage)
            $script:combo++
            $script:message = "TEKME ISABET ETTI! HASAR: $damage"
            SetEffect "** TEKME -$damage **" "Red" 320
        } else {
            $script:combo = 0
            $script:message = "TEKME ISKALADI!"
            SetEffect ". iska ." "DarkGray" 220
        }
        $script:energy = [Math]::Min(100,$script:energy+10)
    }

    if ($type -eq "SPECIAL") {
        SetP1Action "SPECIAL" 340
        if ($script:energy -lt 25) {
            $script:message = "ENERJI YETERSIZ! (25 ENERJI GEREK)"
        } else {
            $script:energy -= 25
            if ($distance -le 52) {
                $damage = 36
                $script:hp2 = [Math]::Max(0,$script:hp2-$damage)
                $script:combo++
                $script:message = "!!! OZEL SALDIRI ISABET (-$damage) !!!"
                SetEffect ">>> OZEL -$damage <<<" "Cyan" 420
            } else {
                $script:combo = 0
                $script:message = "OZEL SALDIRI ISKALADI!"
                SetEffect "~ iska ~" "DarkGray" 260
            }
        }
    }
}

function EnemyTurn {
    if ($script:hp1 -le 0 -or $script:hp2 -le 0) { return }

    $now = [DateTime]::UtcNow
    $aiDelay = GetEnemyAIDelayMs $script:level
    if (($now-$script:lastAI).TotalMilliseconds -lt $aiDelay) { return }

    $script:lastAI = $now
    $isBoss = IsBossLevel $script:level
    $script:enemyEnergy = [Math]::Min(100, $script:enemyEnergy + (2 + [int]($script:level / 3)))
    $distance = [Math]::Abs($script:p2-$script:p1)
    $step = [Math]::Min(10, 3 + [int](($script:level - 1) / 4))
    $dmgScale = GetEnemyDamageScale $script:level

    if ($distance -gt 26) {
        if ($script:p2 -gt $script:p1) {
            $script:p2 = [Math]::Max($script:p1+14,$script:p2-$step)
        } else {
            $script:p2 = [Math]::Min($script:p1-14,$script:p2+$step)
        }
        $script:p2WalkStep = ($script:p2WalkStep + 1) % 2
        $script:message = if ($isBoss) { "BOSS YAKLASIYOR!" } else { "LVL " + $script:level + "/50 RAKIP YAKLASIYOR!" }
    } else {
        $move = Get-Random -Minimum 1 -Maximum 6

        if ($move -eq 1) {
            SetP2Action "PUNCH" 260
            $baseDmg = 10
            $script:message = if ($isBoss) { "BOSS YUMRUK ATTI!" } else { "RAKIP YUMRUK ATTI!" }
            SetEffect "! DARBE !" "Red" 280
        } elseif ($move -eq 2) {
            SetP2Action "KICK" 280
            $baseDmg = 15
            $script:message = if ($isBoss) { "BOSS TEKME ATTI!" } else { "RAKIP TEKME ATTI!" }
            SetEffect "!! TEKME !!" "Red" 300
        } elseif ($move -ge 3 -and $script:enemyEnergy -ge 25) {
            SetP2Action "SPECIAL" 340
            $baseDmg = 24
            $script:enemyEnergy -= 25
            $script:message = if ($isBoss) { "BOSS ULTRA OZEL SALDIRI YAPTI!" } else { "RAKIP OZEL SALDIRI YAPTI!" }
            SetEffect "### BOSS NOVA ###" "Magenta" 420
        } else {
            SetP2Action "PUNCH" 240
            $baseDmg = 7
            $script:message = if ($isBoss) { "BOSS SALDIRDI!" } else { "RAKIP SALDIRDI!" }
            SetEffect "* VURUS *" "Yellow" 240
        }

        if ($now -lt $script:jumpUntil -and $move -le 2) {
            $script:message += " ZIPLAYARAK SAVUSTURDUN!"
            SetEffect "^ SAVUSTURULDU ^" "Green" 300
            return
        }

        $damage = [Math]::Max(1, [int][Math]::Round($baseDmg * $dmgScale))

        if ($now -lt $script:guardUntil) {
            $damage = [Math]::Max(1,[int]($damage/3))
            $script:message += " SAVUNMA HASARI AZALTTI!"
            SetEffect "[ BLOKLANDI ]" "Blue" 300
        }

        $script:hp1 = [Math]::Max(0,$script:hp1-$damage)
    }
}

function CycleDifficulty {
    switch ($script:difficulty) {
        "KOLAY"  { $script:difficulty = "NORMAL" }
        "NORMAL" { $script:difficulty = "ZOR" }
        "ZOR"    { $script:difficulty = "KOLAY" }
    }
    [void](SaveGame)
    $script:lastFrameKey = ""
}

function HandlePauseInput($key,$fromGame) {
    if ($fromGame) {
        switch ($key) {
            27 { $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "GAME" }
            49 { $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "GAME" }
            50 { CycleDifficulty }
            51 { $script:showEffects = -not $script:showEffects; [void](SaveGame); $script:lastFrameKey = "" }
            52 { [XInputReader]::ToggleFullScreen(); $script:lastFrameKey = "" }
            53 { [void](SaveGame); $script:message = "CMD_KAYET DOSYASINA KAYDEDILDI!" }
            54 { [void](SaveGame); $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "MENU" }
            55 { [void](SaveGame); $script:running = $false }
        }
    } else {
        switch ($key) {
            27 { $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "MENU" }
            49 { $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "MENU" }
            50 { CycleDifficulty }
            51 { $script:showEffects = -not $script:showEffects; [void](SaveGame); $script:lastFrameKey = "" }
            52 { [XInputReader]::ToggleFullScreen(); $script:lastFrameKey = "" }
            53 { [void](SaveGame); $script:lastFrameKey = "" }
            54 { [void](SaveGame); $script:running = $false }
        }
    }
}

function HandleMouse($absX,$absY,$buttons,$flags) {
    $x = $absX - (GetOffsetX)
    $y = $absY - (GetOffsetY)

    if (($buttons -band 2) -ne 0 -and $flags -eq 1) {
        if ($script:screen -eq "GAME") {
            $script:guardUntil = [DateTime]::UtcNow.AddMilliseconds(1150)
            $script:message = "FARE ILE SAVUNMA POZISYONU!"
            SetEffect "[ SAVUNMA ]" "Blue" 320
        }
        return
    }

    if (($buttons -band 1) -eq 0 -or $flags -ne 1) { return }

    if ($script:screen -eq "MENU") {
        if ($y -ge 13 -and $y -le 15) {
            ResetGame $false
        } elseif ($y -ge 16 -and $y -le 18) {
            ResetGame $true
        } elseif ($y -ge 19 -and $y -le 21) {
            $script:lastFrameKey = ""
            $script:lastScreen = ""
            $script:screen = "SETTINGS_MENU"
        } elseif ($y -ge 22 -and $y -le 24) {
            [void](SaveGame)
            $script:running = $false
        }
        return
    }

    if ($script:screen -eq "PAUSE" -or $script:screen -eq "SETTINGS_MENU") {
        $fromGame = ($script:screen -eq "PAUSE")
        if ($y -ge 10 -and $y -le 12) { HandlePauseInput 49 $fromGame }
        elseif ($y -ge 13 -and $y -le 15) { HandlePauseInput 50 $fromGame }
        elseif ($y -ge 16 -and $y -le 18) { HandlePauseInput 51 $fromGame }
        elseif ($y -ge 19 -and $y -le 21) { HandlePauseInput 52 $fromGame }
        elseif ($y -ge 22 -and $y -le 24) { HandlePauseInput 53 $fromGame }
        elseif ($y -ge 25 -and $y -le 27) { HandlePauseInput 54 $fromGame }
        elseif ($fromGame -and $y -ge 28 -and $y -le 30) { HandlePauseInput 55 $fromGame }
        return
    }

    if ($script:screen -eq "RESULT") {
        if ($y -ge 16 -and $y -le 18) {
            if ($script:hp2 -le 0) {
                if ($script:level -lt $script:maxLevel) {
                    $script:level++
                }
                ResetGame $false
            } else {
                ResetGame $false
            }
        } elseif ($y -ge 19 -and $y -le 21) {
            [void](SaveGame)
            $script:lastFrameKey = ""
            $script:lastScreen = ""
            $script:screen = "MENU"
        } elseif ($y -ge 22 -and $y -le 24) {
            [void](SaveGame)
            $script:running = $false
        }
        return
    }

    if ($script:screen -eq "GAME") {
        if ($y -eq 37) {
            if ($x -le 13) { PlayerAction 65 }
            elseif ($x -le 26) { PlayerAction 68 }
            elseif ($x -le 41) { PlayerAction 87 }
            elseif ($x -le 56) { PlayerAction 70 }
            elseif ($x -le 71) { PlayerAction 71 }
            elseif ($x -le 85) { PlayerAction 83 }
            elseif ($x -le 99) { PlayerAction 69 }
            elseif ($x -le 114) { PlayerAction 27 }
            else { PlayerAction 81 }
            return
        }

        $distance = [Math]::Abs($script:p2 - $script:p1)
        if ($x -gt ($script:p1 + 18) -and $distance -gt 28) {
            $script:p1 = [Math]::Min(108, $script:p1 + 6)
            $script:p1WalkStep = ($script:p1WalkStep + 1) % 2
            $script:message = "FARE ILE YAKLASILDI!"
            if ($script:energy -ge 25) {
                Attack "SPECIAL"
            } else {
                Attack "PUNCH"
            }
        } elseif ($x -lt ($script:p1 - 2) -and $distance -gt 28) {
            $script:p1 = [Math]::Max(3, $script:p1 - 6)
            $script:p1WalkStep = ($script:p1WalkStep + 1) % 2
            $script:message = "FARE ILE SOLA HAREKET!"
        } else {
            if ($distance -le 28) {
                Attack "PUNCH"
            } elseif ($distance -le 34) {
                Attack "KICK"
            } elseif ($script:energy -ge 25) {
                Attack "SPECIAL"
            } else {
                $script:p1 = [Math]::Min(108, $script:p1 + 6)
                $script:p1WalkStep = ($script:p1WalkStep + 1) % 2
                Attack "PUNCH"
            }
        }
    }
}

try {
    [Console]::Title = "XSX ASCII FIGHTER - 50 LEVEL ARENA"
    [Console]::CursorVisible = $false
    try {
        $targetW = [Math]::Min(136, [Console]::LargestWindowWidth)
        $targetH = [Math]::Min(42, [Console]::LargestWindowHeight)
        if ($targetW -ge 50 -and $targetH -ge 24) {
            [Console]::SetWindowSize($targetW, $targetH)
            [Console]::SetBufferSize($targetW, $targetH)
        }
    } catch {}
    Start-Sleep -Milliseconds 150
    [XInputReader]::ToggleFullScreen()
    Start-Sleep -Milliseconds 150

    while ($script:running) {
        if ($script:screen -eq "MENU") {
            $mKey = "MENU|$($script:level)|$($script:wins)|$($script:losses)|$($script:difficulty)|$(GetWinW)|$(GetWinH)"
            if ($mKey -ne $script:lastFrameKey) {
                $script:lastFrameKey = $mKey
                $script:lastScreen = "MENU"
                try { [Console]::Clear() } catch {}
                DrawMenu
            }
        } elseif ($script:screen -eq "PAUSE") {
            $pKey = "PAUSE|$($script:difficulty)|$($script:showEffects)|$(GetWinW)|$(GetWinH)"
            if ($pKey -ne $script:lastFrameKey) {
                $script:lastFrameKey = $pKey
                $script:lastScreen = "PAUSE"
                try { [Console]::Clear() } catch {}
                DrawPauseOrSettings "OYUN DURAKLATILDI (ESC MENUSU)" $true
            }
        } elseif ($script:screen -eq "SETTINGS_MENU") {
            $sKey = "SETTINGS|$($script:difficulty)|$($script:showEffects)|$(GetWinW)|$(GetWinH)"
            if ($sKey -ne $script:lastFrameKey) {
                $script:lastFrameKey = $sKey
                $script:lastScreen = "SETTINGS_MENU"
                try { [Console]::Clear() } catch {}
                DrawPauseOrSettings "AYARLAR VE KONTROLLER" $false
            }
        } elseif ($script:screen -eq "GAME") {
            EnemyTurn
            DrawGame

            if ($script:hp2 -le 0) {
                $script:wins++
                if ($script:level -lt $script:maxLevel) {
                    $script:level++
                }
                [void](SaveGame)
                $script:lastFrameKey = ""
                $script:lastScreen = ""
                $script:screen = "RESULT"
                $script:message = "KAZANDIN! KAYIT GUNCELLENDI -> LEVEL " + $script:level + "/" + $script:maxLevel
            } elseif ($script:hp1 -le 0) {
                $script:losses++
                [void](SaveGame)
                $script:lastFrameKey = ""
                $script:lastScreen = ""
                $script:screen = "RESULT"
                $script:message = "LEVEL " + $script:level + "/" + $script:maxLevel + "'DE YENILDIN! KALDIGINDAN DEVAM ET!"
            }
        } elseif ($script:screen -eq "RESULT") {
            $rKey = "RESULT|$($script:level)|$($script:hp2)|$($script:message)|$(GetWinW)|$(GetWinH)"
            if ($rKey -ne $script:lastFrameKey) {
                $script:lastFrameKey = $rKey
                $script:lastScreen = "RESULT"
                try { [Console]::Clear() } catch {}
                DrawSceneFrame
                DrawText 54 8 "MAC SONUCU (CMD_KAYET)" "Yellow"
                DrawText 38 12 $script:message "Cyan"
                if ($script:hp2 -le 0) {
                    DrawText 38 17 ("1 - SONRAKI MACA GEC (LEVEL " + $script:level + " / 50)") "Green"
                } else {
                    DrawText 38 17 ("1 - KALDIGIM LEVELDEN TEKRAR DENE (LEVEL " + $script:level + " / 50)") "Green"
                }
                DrawText 38 20 "2 - ANA MENU" "White"
                DrawText 38 23 "3 - KAYDET VE CIKIS" "Red"
                DrawText 38 27 "FAREYLE SEC VEYA KLAVYE 1 / 2 / 3 TUSUNA BAS" "Yellow"
            }
        }

        $events = [XInputReader]::Poll($handle)

        foreach ($event in $events) {
            if (!$event) { continue }
            $parts = $event.Split("|")

            if ($parts[0] -eq "K" -and $parts[1] -eq "1") {
                $vk = [int]$parts[2]

                if ($script:screen -eq "MENU") {
                    if ($vk -eq 49) { ResetGame $false }
                    elseif ($vk -eq 50) { ResetGame $true }
                    elseif ($vk -eq 51) { $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "SETTINGS_MENU" }
                    elseif ($vk -eq 52) { [void](SaveGame); $script:running = $false }
                } elseif ($script:screen -eq "PAUSE") {
                    HandlePauseInput $vk $true
                } elseif ($script:screen -eq "SETTINGS_MENU") {
                    HandlePauseInput $vk $false
                } elseif ($script:screen -eq "GAME") {
                    PlayerAction $vk
                } elseif ($script:screen -eq "RESULT") {
                    if ($vk -eq 49) {
                        ResetGame $false
                    } elseif ($vk -eq 50) {
                        [void](SaveGame)
                        $script:lastFrameKey = ""; $script:lastScreen = ""; $script:screen = "MENU"
                    } elseif ($vk -eq 51 -or $vk -eq 81) {
                        [void](SaveGame)
                        $script:running = $false
                    }
                }
            }

            if ($parts[0] -eq "M") {
                HandleMouse ([int]$parts[1]) ([int]$parts[2]) ([int]$parts[3]) ([int]$parts[4])
            }
        }

        Start-Sleep -Milliseconds 35
    }
}
finally {
    [void](SaveGame)
    [void][XInputReader]::SetConsoleMode($handle,$oldMode)
    [Console]::CursorVisible = $true
    [Console]::ResetColor()
    try { [Console]::Clear() } catch {}
    Write-Host "XSX ASCII FIGHTER KAPATILDI. KAYIT DOSYASI: $($script:savePath)"
}