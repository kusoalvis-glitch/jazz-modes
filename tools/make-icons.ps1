# ============================================================
# make-icons.ps1 — 產生 App 圖示（筆記紙＋小鍵盤＋螢光筆與藍筆圈）
#   powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
# ============================================================
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$icons = Join-Path $root 'icons'

function New-Icon([int]$size, [string]$out) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $s = $size / 512.0
  $g.Clear([System.Drawing.Color]::FromArgb(251, 247, 236))
  # 淡藍橫線
  $linePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(201, 220, 238)), (3 * $s)
  for ($y = 40; $y -lt 512; $y += 44) { $g.DrawLine($linePen, 0, $y * $s, $size, $y * $s) }
  # 紅色邊線
  $red = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(233, 165, 165)), (5 * $s)
  $g.DrawLine($red, 70 * $s, 0, 70 * $s, $size)
  # 小鍵盤（7 白鍵）
  $ink = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(43, 43, 51)), (7 * $s)
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 254, 248))
  $black = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(46, 46, 54))
  $kx = 110; $ky = 150; $kw = 46; $kh = 230
  for ($i = 0; $i -lt 7; $i++) {
    $g.FillRectangle($white, ($kx + $i * $kw) * $s, $ky * $s, $kw * $s, $kh * $s)
    $g.DrawRectangle($ink, ($kx + $i * $kw) * $s, $ky * $s, $kw * $s, $kh * $s)
  }
  # 黃色螢光筆（特徵音）
  $hl = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(160, 255, 224, 60))
  $g.FillRectangle($hl, ($kx + 5 * $kw + 4) * $s, ($ky + 150) * $s, ($kw - 8) * $s, 50 * $s)
  foreach ($b in 0, 1, 3, 4, 5) {
    $g.FillRectangle($black, ($kx + ($b + 1) * $kw - 15) * $s, $ky * $s, 30 * $s, 140 * $s)
  }
  # 藍色原子筆圈（主音）
  $blue = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(47, 79, 168)), (9 * $s)
  $blue.StartCap = 'Round'; $blue.EndCap = 'Round'
  $g.DrawArc($blue, ($kx - 14) * $s, ($ky + 140) * $s, ($kw + 28) * $s, 74 * $s, 200, 335)
  $g.Dispose()
  $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}
New-Icon 512 (Join-Path $icons 'icon-512.png')
New-Icon 192 (Join-Path $icons 'icon-192.png')
New-Icon 180 (Join-Path $icons 'apple-touch-icon.png')
Get-ChildItem $icons | ForEach-Object { "{0}  {1:N0} KB" -f $_.Name, ($_.Length / 1KB) }
