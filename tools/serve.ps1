# ============================================================
# serve.ps1 — 本機預覽伺服器（只給自己的電腦用，不需要安裝任何軟體）
#   powershell -ExecutionPolicy Bypass -File tools\serve.ps1
# 然後用瀏覽器打開 http://localhost:8765/
# sw.js 的版本號會自動換成「所有檔案最後修改時間」，改了任何檔案就會出現更新提示。
# ============================================================
param([int]$Port = 8765)
$root = Split-Path -Parent $PSScriptRoot
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'; '.png' = 'image/png'
  '.mp3' = 'audio/mpeg'; '.woff2' = 'font/woff2'; '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/plain; charset=utf-8'
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/"

function Get-BuildVersion {
  $t = (Get-ChildItem $root -Recurse -File | Where-Object { $_.FullName -notmatch '\\tools\\' } |
    Measure-Object -Property LastWriteTimeUtc -Maximum).Maximum
  return 'dev-' + $t.ToString('yyyyMMddHHmmss')
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($path -eq '') { $path = 'index.html' }
    $full = [IO.Path]::GetFullPath((Join-Path $root $path))
    if (-not $full.StartsWith($root) -or -not (Test-Path $full -PathType Leaf)) {
      $res.StatusCode = 404; $bytes = [Text.Encoding]::UTF8.GetBytes('not found')
    } else {
      $ext = [IO.Path]::GetExtension($full).ToLower()
      $res.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' })
      $res.Headers.Add('Cache-Control', 'no-cache')
      if ($path -eq 'sw.js') {
        $text = [IO.File]::ReadAllText($full, [Text.Encoding]::UTF8).Replace('__BUILD_VERSION__', (Get-BuildVersion))
        $bytes = (New-Object Text.UTF8Encoding $false).GetBytes($text)
      } else {
        $bytes = [IO.File]::ReadAllBytes($full)
      }
    }
    if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.ContentLength64 = $bytes.Length; $res.OutputStream.Write($bytes, 0, $bytes.Length) }
  } catch {
    $res.StatusCode = 500
  } finally {
    $res.Close()
  }
}
