# Puts out\Blob in its place, with a Start menu entry, and starts it. Your chats and settings (%APPDATA%\Blob) are not touched.
#   powershell -ExecutionPolicy Bypass -File tools\install.ps1
$ErrorActionPreference = 'Stop'
$from = Join-Path (Split-Path $PSScriptRoot) 'out\Blob'
$to = Join-Path $env:LOCALAPPDATA 'Programs\Blob'
$exe = Join-Path $to 'Blob.exe'
if (-not (Test-Path "$from\Blob.exe")) { throw 'Build it first: node tools/build.js' }
if (Get-Process Blob -ErrorAction SilentlyContinue) {
  & $exe --quit | Out-Null      # asks the one that runs to close by itself
  for ($i = 0; $i -lt 40 -and (Get-Process Blob -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 150 }
  if (Get-Process Blob -ErrorAction SilentlyContinue) { throw 'Blob is still running. Right-click it, Quit, and try again.' }
}
robocopy $from $to /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying failed ($LASTEXITCODE)" }
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Blob.lnk'
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($link)
$s.TargetPath = $exe; $s.WorkingDirectory = $to; $s.Description = 'Blob'; $s.Save()
explorer.exe $link              # started by Windows itself, so it does not depend on this window
Start-Sleep 6
"installed in $to"
"running: $((Get-Process Blob -ErrorAction SilentlyContinue | Measure-Object).Count) processes"
"starts with Windows: $([bool]((Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run').PSObject.Properties | Where-Object { $_.Value -like '*Blob.exe*' }))"
if (Test-Path "$env:APPDATA\Blob\log.txt") { Get-Content "$env:APPDATA\Blob\log.txt" -Tail 5 }
