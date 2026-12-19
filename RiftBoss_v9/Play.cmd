@echo off
setlocal DisableDelayedExpansion
set "GAME_HOME=%~dp0"
echo Building the offline game from this folder ...
powershell.exe -NoLogo -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop'; " ^
  "try { " ^
  "  $root=$env:GAME_HOME; " ^
  "  $assets=Join-Path $root 'assets'; " ^
  "  $source=[IO.File]::ReadAllText((Join-Path $root 'index.html')); " ^
  "  $marker='<script src='; " ^
  "  $cut=$source.IndexOf($marker); " ^
  "  if($cut -lt 0){throw 'Cannot locate the V9 script list.'}; " ^
  "  $head=$source.Substring(0,$cut); " ^
  "  $boundsText=[regex]::Match($head,'window[.]RIFT_BOUNDS=(\{.+?\});window[.]RIFT_SONGS=').Groups[1].Value; " ^
  "  $bounds=ConvertFrom-Json -InputObject $boundsText; " ^
  "  if(-not $bounds){throw 'Missing RIFT_BOUNDS.'}; " ^
  "  $cache=Join-Path $env:LOCALAPPDATA 'Nightcastle-GameJam-3'; " ^
  "  [void][IO.Directory]::CreateDirectory($cache); " ^
  "  $html=Join-Path $cache 'V9.html'; " ^
  "  $temp=Join-Path $cache ([IO.Path]::GetRandomFileName()); " ^
  "  $utf8=[Text.UTF8Encoding]::new($false); " ^
  "  $w=[IO.StreamWriter]::new($temp,$false,$utf8); " ^
  "  try { " ^
  "    $w.Write($head+'<script>window.RIFT_DATA={};window.RIFT_SHOWCASE={};'); " ^
  "    foreach($key in $bounds.PSObject.Properties.Name){ " ^
  "      $ext=$bounds.$key.ext; if(-not $ext){$ext='png'}; " ^
  "      $file=Join-Path $assets ($key+'.'+$ext); " ^
  "      $w.Write(('window.RIFT_DATA[''{0}'']=''data:image/{1};base64,' -f $key,$ext)); " ^
  "      $w.Write([Convert]::ToBase64String([IO.File]::ReadAllBytes($file))); " ^
  "      $w.Write(''';'); " ^
  "    }; " ^
  "    $count=0; " ^
  "    foreach($file in @('opening.mp4','violet.mp4','frost.mp4','inferno.mp4','abyss.mp4','frostAura.webp','infernoAura.webp','abyssAura.webp','stage3a.mp3','stage3b.mp3','change.mp3')){ " ^
  "      $path=Join-Path $assets $file; " ^
  "      if($file.EndsWith('.mp3')){ " ^
  "        if(-not [IO.File]::Exists($path)){continue}; " ^
  "        $len=(Get-Item -LiteralPath $path).Length; " ^
  "        if($len -lt 32768 -or $len -gt 32000000){continue}; " ^
  "        $count++; " ^
  "      }; " ^
  "      $w.Write(('window.RIFT_SHOWCASE[''{0}'']=''' -f $file)); " ^
  "      $w.Write([Convert]::ToBase64String([IO.File]::ReadAllBytes($path))); " ^
  "      $w.Write(''';'); " ^
  "    }; " ^
  "    $w.Write('</script>'); " ^
  "    $scripts=[regex]::Matches($source,'<script src=.([a-z0-9-]+[.]js).></script>'); " ^
  "    if($scripts.Count -ne 6){throw 'Missing V9 game scripts.'}; " ^
  "    foreach($s in $scripts){ " ^
  "      $file=$s.Groups[1].Value; " ^
  "      $w.WriteLine('<script>'); " ^
  "      $w.WriteLine([IO.File]::ReadAllText((Join-Path $root $file))); " ^
  "      if($file -eq 'music.js'){$w.WriteLine(';window.RiftMusic.setOnline(false);')}; " ^
  "      $w.WriteLine('</script>'); " ^
  "    }; " ^
  "    $w.WriteLine('</html>'); " ^
  "  } finally {$w.Dispose()}; " ^
  "  if([IO.File]::Exists($html)){[IO.File]::Replace($temp,$html,[System.Management.Automation.Language.NullString]::Value)}else{[IO.File]::Move($temp,$html)}; " ^
  "  Write-Host ('Suno MP3 embedded: '+$count+'/3. Built-in music and effects ready.'); " ^
  "  Write-Host $html; " ^
  "  Start-Process -FilePath $html; " ^
  "  exit 0; " ^
  "} catch {Write-Host $_.Exception.Message -ForegroundColor Red;exit 1}; "
set "rc=%errorlevel%"
if not "%rc%"=="0" pause
exit /b %rc%
