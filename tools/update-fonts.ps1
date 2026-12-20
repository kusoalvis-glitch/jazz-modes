# ============================================================
# update-fonts.ps1 — 重新產生字型檔（中文字型只保留介面用到的字）
# 什麼時候要執行：改了介面上的中文字，tests.html 的「缺字掃描」出現 ❌ 時。
# 怎麼執行：在 jazz-modes 資料夾按右鍵「在終端機中開啟」，輸入
#   powershell -ExecutionPolicy Bypass -File tools\update-fonts.ps1
# 字型來源：Google Fonts（只下載子集，所以檔案很小）
# ============================================================
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$fonts = Join-Path $root 'fonts'
$ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

# 1. 收集介面用到的字
$files = @(Get-ChildItem $root -Include *.html, *.js -Recurse | Where-Object { $_.FullName -notmatch '\\vendor\\' -and $_.FullName -notmatch '\\tools\\' })
$set = New-Object 'System.Collections.Generic.SortedSet[int]'
foreach ($f in $files) {
  $text = [IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8)
  foreach ($ch in $text.ToCharArray()) {
    $cp = [int]$ch
    if ($cp -lt 0x80) { continue }
    if ($cp -ge 0xD800 -and $cp -le 0xDFFF) { continue }      # 𝄫 𝄪 由符號字型負責
    if ($cp -ge 0x266D -and $cp -le 0x266F) { continue }      # ♭ ♮ ♯ 由符號字型負責
    if ($cp -eq 0xFEFF) { continue }
    [void]$set.Add($cp)
  }
}
$zh = -join ($set | ForEach-Object { [char]$_ })
$ascii = -join (32..126 | ForEach-Object { [char]$_ })
Write-Host ("介面用到的非英文字：{0} 個" -f $set.Count)

function Get-Subset($family, $text, $out) {
  $url = 'https://fonts.googleapis.com/css2?family=' + $family + '&display=swap&text=' + [uri]::EscapeDataString($text)
  $css = curl.exe -sfL -A $ua $url
  if (-not $css) { throw "無法取得字型：$family" }
  $m = [regex]::Matches(($css -join "`n"), 'url\((https://[^)]+)\)')
  if ($m.Count -ne 1) { throw "字型 $family 回傳了 $($m.Count) 個檔案" }
  curl.exe -sfL -A $ua -o $out $m[0].Groups[1].Value
  Write-Host ("{0} → {1:N0} KB" -f (Split-Path $out -Leaf), ((Get-Item $out).Length / 1KB))
}

Get-Subset 'LXGW+WenKai+TC' $zh (Join-Path $fonts 'LXGWWenKaiTC-subset.woff2')
Get-Subset 'Patrick+Hand' ($ascii + [char]0xB7) (Join-Path $fonts 'PatrickHand.woff2')
Get-Subset 'Caveat:wght@700' $ascii (Join-Path $fonts 'Caveat.woff2')
Get-Subset 'Noto+Music' ([string][char]0x266D + [char]0x266E + [char]0x266F + [char]::ConvertFromUtf32(0x1D12A) + [char]::ConvertFromUtf32(0x1D12B)) (Join-Path $fonts 'NotoMusic-subset.woff2')
[IO.File]::WriteAllText((Join-Path $fonts 'subset-chars.txt'), $zh, (New-Object Text.UTF8Encoding $false))
Write-Host '完成。請重新整理 tests.html 確認缺字掃描是 ✅'
