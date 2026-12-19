@echo off
setlocal DisableDelayedExpansion
set "GAME_HOME=%~dp0"
echo Checking the three V9 Suno MP3 files. Existing tracks will not be overwritten.
powershell.exe -NoLogo -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; " ^
  "try { " ^
  "  $dest=Join-Path $env:GAME_HOME 'assets'; " ^
  "  $tracks=[ordered]@{ " ^
  "  'stage3a.mp3' = 'c3c578e9-8f8b-476a-9ea4-04b0c1dce7cf'; " ^
  "  'stage3b.mp3' = 'df835c09-ce42-4fd7-9c2b-ba7e3b890fce'; " ^
  "  'change.mp3' = '79ac33c1-8a52-4d3b-9233-e556b54a3aee'; " ^
  "  }; " ^
  "  function Test-Mp3([byte[]]$bytes){ " ^
  "    if($bytes.Length -lt 32768 -or $bytes.Length -gt 32000000){return $false}; " ^
  "    $p=0; " ^
  "    if([Text.Encoding]::ASCII.GetString($bytes,0,3) -eq 'ID3'){ " ^
  "      $p=10+($bytes[6]*2097152)+($bytes[7]*16384)+($bytes[8]*128)+$bytes[9]; " ^
  "      if($bytes[5] -band 16){$p+=10}; " ^
  "    }; " ^
  "    for($i=0;$i -lt 4;$i++){ " ^
  "      if($p -lt 0 -or $p+4 -gt $bytes.Length){return $false}; " ^
  "      $h1=$bytes[$p+1];$h2=$bytes[$p+2];$ver=($h1 -shr 3) -band 3; " ^
  "      if(($bytes[$p] -ne 255) -or (($h1 -band 224) -ne 224) -or (($h1 -band 6) -ne 2) -or ($ver -eq 1)){return $false}; " ^
  "      $br=$h2 -shr 4; $sr=($h2 -shr 2) -band 3; " ^
  "      if($br -eq 0 -or $br -eq 15 -or $sr -eq 3){return $false}; " ^
  "      $rate=@(44100,48000,32000)[$sr]; " ^
  "      $kb=@(0,32,40,48,56,64,80,96,112,128,160,192,224,256,320)[$br]; " ^
  "      if($ver -ne 3){$kb=@(0,8,16,24,32,40,48,56,64,80,96,112,128,144,160)[$br]}; " ^
  "      if($ver -eq 0){$rate=$rate/2}; " ^
  "      $p+=[int][Math]::Floor(144000.0*$kb/$rate)+(($h2 -shr 1) -band 1); " ^
  "    }; " ^
  "    return ($p -le $bytes.Length); " ^
  "  }; " ^
  "  if((Get-Item -LiteralPath $dest -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'The assets folder is a link.'}; " ^
  "  Add-Type -AssemblyName System.Net.Http; " ^
  "  [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12; " ^
  "  $handler=New-Object System.Net.Http.HttpClientHandler; " ^
  "  $handler.UseCookies=$false; $handler.AllowAutoRedirect=$false; " ^
  "  $client=[Net.Http.HttpClient]::new($handler); " ^
  "  $client.MaxResponseContentBufferSize=32000000; " ^
  "  $client.Timeout=[TimeSpan]::FromSeconds(35); " ^
  "  $count=0; " ^
  "  foreach($name in $tracks.Keys){ " ^
  "    $out=Join-Path $dest $name; " ^
  "    try{ " ^
  "      if(Test-Path -LiteralPath $out){ " ^
  "        $item=Get-Item -LiteralPath $out -Force; " ^
  "        if(($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $item.Length -gt 32000000 -or -not (Test-Mp3 ([IO.File]::ReadAllBytes($out)))){throw 'Check existing file manually. No overwrite.'}; " ^
  "      }else{ " ^
  "        Write-Host ('Getting '+$name+' from cdn1.suno.ai ...'); " ^
  "        $url='https://cdn1.suno.ai/'+$tracks[$name]+'.mp3'; " ^
  "        $data=$client.GetByteArrayAsync($url).GetAwaiter().GetResult(); " ^
  "        if(-not (Test-Mp3 $data)){throw 'No valid MP3 response.'}; " ^
  "        $stream=[IO.File]::Open($out,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None); " ^
  "        try{$stream.Write($data,0,$data.Length)}finally{$stream.Dispose()}; " ^
  "        if(-not (Test-Mp3 ([IO.File]::ReadAllBytes($out)))){throw 'Saved file failed its check.'}; " ^
  "      }; " ^
  "      Write-Host ('OK   '+$name) -ForegroundColor Green; $count++; " ^
  "    }catch{Write-Host ('CHECK   '+$name+'   '+$_.Exception.Message) -ForegroundColor Yellow}; " ^
  "  }; " ^
  "  $client.Dispose(); " ^
  "  Write-Host ('Suno MP3: '+$count+'/3'); " ^
  "  if($count -ne 3){Write-Host 'Missing music will use the built-in soundtrack. Read README-V9.md for manual import.';exit 2}; " ^
  "  exit 0; " ^
  "} catch {Write-Host $_.Exception.Message -ForegroundColor Red;exit 1}; "
set "rc=%errorlevel%"
if /i not "%~1"=="--copy" pause
exit /b %rc%
