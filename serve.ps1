# serve.ps1 (ASCII-only) - tiny static file server for the InWords app
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://localhost:8765/')
$listener.Start()
Write-Output ('serving ' + $root + ' at http://localhost:8765/')

$script:ttsCache = @{}
$script:ttsOrder = New-Object System.Collections.ArrayList
$script:ttsLimit = 180

function Split-Tts([string]$text, [int]$limit) {
    $t = ($text -replace '\s+', ' ').Trim()
    if (-not $t) { return @() }
    if ($t.Length -le $limit) { return @($t) }
    $parts = New-Object System.Collections.ArrayList
    $cur = ''
    $punct = ([string][char]0x3002) + ([string][char]0xFF01) + ([string][char]0xFF1F) + '!?' + ([string][char]0xFF1B) + ';' + "`n"
    $rx = New-Object System.Text.RegularExpressions.Regex ('[^' + $punct + ']+[' + $punct + ']*')
    foreach ($m in $rx.Matches($t)) {
        $piece = $m.Value
        if (-not $piece) { continue }
        if ($cur -and (($cur.Length + $piece.Length) -gt $limit)) { [void]$parts.Add($cur); $cur = '' }
        while ($piece.Length -gt $limit) {
            $seg = $piece.Substring(0, $limit)
            $cut = 0
            $breaks = @(([string][char]0xFF0C), ',', ([string][char]0x3001), ([string][char]0xFF1A), ':', ' ')
            foreach ($ch in $breaks) {
                $k = $seg.LastIndexOf($ch)
                if (($k + 1) -gt $cut) { $cut = $k + 1 }
            }
            if ($cut -lt [int]($limit / 2)) { $cut = $limit }
            $head = $piece.Substring(0, $cut).Trim()
            if ($head) { [void]$parts.Add($head) }
            $piece = $piece.Substring($cut).Trim()
        }
        $cur += $piece
        if ($cur.Length -ge $limit) { [void]$parts.Add($cur.Trim()); $cur = '' }
    }
    if ($cur.Trim()) { [void]$parts.Add($cur.Trim()) }
    return $parts.ToArray()
}

function Get-TtsChunk([string]$text, [string]$lang) {
    $q = [uri]::EscapeDataString($text)
    $tl = [uri]::EscapeDataString($lang)
    $urls = @(
        ('https://translate.google.com/translate_tts?ie=UTF-8&q=' + $q + '&tl=' + $tl + '&client=tw-ob'),
        ('https://translate.googleapis.com/translate_tts?ie=UTF-8&q=' + $q + '&tl=' + $tl + '&client=gtx')
    )
    for ($a = 0; $a -lt 2; $a++) {
        foreach ($u in $urls) {
            try {
                $wc = New-Object System.Net.WebClient
                $wc.Headers.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
                $wc.Headers.Add('Referer', 'https://translate.google.com/')
                $mp3 = $wc.DownloadData($u)
                if ($mp3 -and $mp3.Length -gt 100) { return $mp3 }
            } catch { }
        }
        Start-Sleep -Milliseconds 200
    }
    return $null
}

function Get-Tts([string]$text, [string]$lang) {
    $key = $lang + '|' + $text
    if ($script:ttsCache.ContainsKey($key)) { return $script:ttsCache[$key] }
    $ms = New-Object System.IO.MemoryStream
    $okAll = $true
    foreach ($chunk in (Split-Tts $text $script:ttsLimit)) {
        $part = Get-TtsChunk $chunk $lang
        if (-not $part) { $okAll = $false; break }
        $ms.Write($part, 0, $part.Length)
    }
    if (-not $okAll -or $ms.Length -le 0) { return $null }
    $mp3 = $ms.ToArray()
    if ($script:ttsCache.Count -ge 400) { $script:ttsCache.Clear(); [void]$script:ttsOrder.Clear() }
    $script:ttsCache[$key] = $mp3
    [void]$script:ttsOrder.Add($key)
    return $mp3
}

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
        $path = $ctx.Request.Url.LocalPath
        if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }
        if ($path -eq '/api/tts') {
            # TTS proxy: Google mp3 same-origin; long text is split into chunks and joined
            $parts = @{}
            foreach ($kv in $ctx.Request.Url.Query.TrimStart('?').Split('&')) {
                if ($kv) {
                    $i = $kv.IndexOf('=')
                    if ($i -gt 0) {
                        $k = [uri]::UnescapeDataString($kv.Substring(0, $i))
                        $v = [uri]::UnescapeDataString($kv.Substring($i + 1).Replace('+', ' '))
                        $parts[$k] = $v
                    }
                }
            }
            $text = $parts['text']
            $lang = $parts['lang']
            if (-not $text) { $ctx.Response.StatusCode = 400; $ctx.Response.Close(); continue }
            if (-not $lang) { $lang = 'zh-CN' }
            if ($text.Length -gt 1500) { $text = $text.Substring(0, 1500) }
            $mp3 = $null
            try { $mp3 = Get-Tts $text $lang } catch { $mp3 = $null }
            if ($mp3) {
                $ctx.Response.ContentType = 'audio/mpeg'
                $ctx.Response.ContentLength64 = $mp3.Length
                $ctx.Response.OutputStream.Write($mp3, 0, $mp3.Length)
            } else {
                $ctx.Response.StatusCode = 502
            }
            try { $ctx.Response.Close() } catch { }
            continue
        }
        $rel = $path.TrimStart('/').Replace('/', '\')
        $file = Join-Path $root $rel
        if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
            $bytes = [IO.File]::ReadAllBytes($file)
            $ext = [IO.Path]::GetExtension($file).ToLower()
            $mime = switch ($ext) {
                '.html' { 'text/html; charset=utf-8' }
                '.js'   { 'application/javascript; charset=utf-8' }
                '.css'  { 'text/css; charset=utf-8' }
                '.png'  { 'image/png' }
                '.svg'  { 'image/svg+xml' }
                default { 'application/octet-stream' }
            }
            $ctx.Response.ContentType = $mime
            $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $ctx.Response.StatusCode = 404
        }
    } catch {
        try { $ctx.Response.StatusCode = 500 } catch { }
    }
    try { $ctx.Response.Close() } catch { }
}
