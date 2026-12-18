@echo off
title ShidoChess Local Static Server
echo Menjalankan server lokal untuk ShidoChess di http://localhost:8787 ...
echo Catatan: MetaMask / WebRTC P2P bekerja paling stabil lewat http://localhost:8787
echo Tekan Ctrl+C di jendela ini untuk menghentikan server.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = '%~dp0'.TrimEnd('\'); " ^
  "$listener = New-Object System.Net.HttpListener; " ^
  "$listener.Prefixes.Add('http://localhost:8787/'); " ^
  "$listener.Start(); " ^
  "Start-Process 'http://localhost:8787/index.html'; " ^
  "$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.webp'='image/webp'; '.glb'='model/gltf-binary'; '.gltf'='model/gltf+json'; '.bin'='application/octet-stream'; '.wasm'='application/wasm'; '.sol'='text/plain; charset=utf-8'; '.md'='text/markdown; charset=utf-8' }; " ^
  "while ($listener.IsListening) { " ^
  "  $ctx = $listener.GetContext(); " ^
  "  try { " ^
  "    $rel = $ctx.Request.Url.AbsolutePath.TrimStart('/'); " ^
  "    if ($rel -eq 'assets/models/manifest.json') { " ^
  "      $mdlDir = Join-Path $root 'assets\models'; " ^
  "      $list = @(); if (Test-Path $mdlDir) { $list = @(Get-ChildItem -Path $mdlDir -Filter '*.glb' | ForEach-Object { $_.Name }) }; " ^
  "      $q = [char]34; $items = ($list | ForEach-Object { $q + $_ + $q }) -join ','; " ^
  "      $json = '{' + $q + 'models' + $q + ':[' + $items + ']}'; " ^
  "      $bytes = [System.Text.Encoding]::UTF8.GetBytes($json); " ^
  "      $ctx.Response.Headers.Add('X-Shido-Manifest', '1'); " ^
  "      $ctx.Response.ContentType = 'application/json; charset=utf-8'; " ^
  "      $ctx.Response.ContentLength64 = $bytes.Length; " ^
  "      if ($ctx.Request.HttpMethod -ne 'HEAD') { $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length) }; " ^
  "      $ctx.Response.Close(); continue; " ^
  "    }; " ^
  "    if ([string]::IsNullOrWhiteSpace($rel)) { $rel = 'index.html' }; " ^
  "    $rel = $rel -replace '/', '\'; " ^
  "    $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel)); " ^
  "    if (-not $full.StartsWith($root) -or -not (Test-Path $full -PathType Leaf)) { " ^
  "      $ctx.Response.StatusCode = 404; " ^
  "      if ($ctx.Request.HttpMethod -ne 'HEAD') { " ^
  "        $buf = [System.Text.Encoding]::UTF8.GetBytes('Not Found'); " ^
  "        $ctx.Response.ContentLength64 = $buf.Length; " ^
  "        $ctx.Response.OutputStream.Write($buf, 0, $buf.Length); " ^
  "      }; " ^
  "      $ctx.Response.Close(); continue; " ^
  "    }; " ^
  "    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant(); " ^
  "    $ctx.Response.Headers.Add('Cache-Control', 'no-store'); " ^
  "    $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }; " ^
  "    $bytes = [System.IO.File]::ReadAllBytes($full); " ^
  "    $ctx.Response.ContentLength64 = $bytes.Length; " ^
  "    if ($ctx.Request.HttpMethod -ne 'HEAD') { " ^
  "      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length); " ^
  "    }; " ^
  "    $ctx.Response.Close(); " ^
  "  } catch { try { $ctx.Response.Close() } catch {} } " ^
  "}"
