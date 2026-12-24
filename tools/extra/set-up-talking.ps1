# Lets Blob hear and speak. It makes a Python of its own for Blob, with four packages, and fetches two speech models.
# Everything runs on this PC afterwards: no sound leaves it.   -Yes: don't ask.   -Speech: another place for the models.
param([switch]$Yes, [string]$Speech = "$env:USERPROFILE\.cache\speech", [string]$Mine = "$env:APPDATA\Blob\python")
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$from = 'https://github.com/k2-fsa/sherpa-onnx/releases/download'
$models = @(
  @{ name = 'speech model (Parakeet, 488 MB)'; url = "$from/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8.tar.bz2"; into = $Speech; made = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'; name2 = 'parakeet-v3'; need = 'encoder.int8.onnx', 'decoder.int8.onnx', 'joiner.int8.onnx', 'tokens.txt' },
  @{ name = '"hey Blob" listener (18 MB)'; url = "$from/kws-models/sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01.tar.bz2"; into = "$Speech\kws"; made = 'sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01'; name2 = 'sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01'; need = , 'tokens.txt' }
)

# A Python that is really there: Windows has a python.exe that only opens the Store.
$py = $null
foreach ($try in @('py', '-3'), @(, 'python')) {
  try { $v = & $try[0] $try[1..9] -c 'import sys; print(sys.version_info >= (3, 10), sys.executable)' 2>$null; if ("$v" -like 'True *') { $py = "$v".Substring(5); break } } catch {}
}
if (-not $py) { 'Talking needs Python 3.10 or newer. Get it from https://www.python.org/downloads/ and open this again.'; exit 1 }

$todo = $models | Where-Object { $m = $_; $m.need | Where-Object { -not (Test-Path "$($m.into)\$($m.name2)\$_") } }
"Python: $py"
'This installs numpy, onnxruntime, sherpa-onnx and faster-whisper (about 300 MB) in ' + $Mine
foreach ($m in $todo) { "and downloads the $($m.name) from github.com/k2-fsa to $($m.into)" }
if (-not $Yes -and (Read-Host 'Go on? (y/n)') -notlike 'y*') { exit 1 }

if (-not (Test-Path "$Mine\Scripts\python.exe")) { & $py -m venv $Mine; if ($LASTEXITCODE) { throw 'Python could not make its own folder.' } }
& "$Mine\Scripts\python.exe" -m pip install --quiet --disable-pip-version-check numpy onnxruntime sherpa-onnx faster-whisper
if ($LASTEXITCODE) { throw 'The packages could not be installed. Is there internet? A very new Python may not have them yet: 3.12 does.' }

foreach ($m in $todo) {
  "Downloading the $($m.name) ..."
  New-Item -ItemType Directory -Force $m.into | Out-Null; $file = "$($m.into)\$($m.made).tar.bz2"
  & "$env:SystemRoot\System32\curl.exe" -L --fail --retry 3 -# -o $file $m.url; if ($LASTEXITCODE) { throw 'The download stopped. Open this again to try once more.' }
  & "$env:SystemRoot\System32\tar.exe" -xf $file -C $m.into; if ($LASTEXITCODE) { throw 'It could not be unpacked. Open this again to try once more.' }
  if ($m.made -ne $m.name2) { Rename-Item "$($m.into)\$($m.made)" $m.name2 }
  Remove-Item $file
}
& "$Mine\Scripts\python.exe" -c 'import numpy, onnxruntime, sherpa_onnx, faster_whisper; print("Done. Blob can hear and speak: Ctrl + Alt + T.")'
