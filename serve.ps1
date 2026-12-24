# serve.ps1 (ASCII-only) - tiny static file server for the InWords app
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add('http://localhost:8765/')
$listener.Start()
Write-Output ('serving ' + $root + ' at http://localhost:8765/')
while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
        $path = $ctx.Request.Url.LocalPath
        if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }
        if ($path -eq '/api/tts') {
            # TTS-прокси: Google отдаёт mp3 только «своим» клиентам, браузерный запрос режется (ORB)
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
            $ttsUrl = 'https://translate.google.com/translate_tts?ie=UTF-8&q=' +
                      [uri]::EscapeDataString($text.Substring(0, [Math]::Min(400, $text.Length))) +
                      '&tl=' + [uri]::EscapeDataString($lang) + '&client=tw-ob'
            try {
                $wc = New-Object System.Net.WebClient
                $wc.Headers.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
                $wc.Headers.Add('Referer', 'https://translate.google.com/')
                $mp3 = $wc.DownloadData($ttsUrl)
                $ctx.Response.ContentType = 'audio/mpeg'
                $ctx.Response.ContentLength64 = $mp3.Length
                $ctx.Response.OutputStream.Write($mp3, 0, $mp3.Length)
            } catch {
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
