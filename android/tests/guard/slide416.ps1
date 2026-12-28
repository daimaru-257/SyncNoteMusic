param([Parameter(Mandatory=$true)][string]$Guard)
$ErrorActionPreference='Stop'
$root=Join-Path (Resolve-Path "$PSScriptRoot/../..") ('build/slide-'+[guid]::NewGuid().ToString('N').Substring(0,8))
New-Item -Type Directory "$root/tests","$root/app/src/main","$root/build/reg"|Out-Null
Copy-Item "$Guard/app/src/main/assets" "$root/app/src/main" -Recurse
Copy-Item "$Guard/build/reg/*.dll","$Guard/build/reg/preview.exe" "$root/build/reg"
$frame=Get-Content "$PSScriptRoot/frame.js.txt" -Raw
$body=Get-Content "$PSScriptRoot/slide416.js" -Raw
($frame+$body+"log('done');}catch(e){log('FAIL '+e.message+' '+e.stack)}}})();")|Set-Content "$root/tests/bridge.js" -Encoding utf8NoBOM
Push-Location "$root/build/reg"
try{& ./preview.exe | Tee-Object "$root/slide.log";if($LASTEXITCODE -or (Get-Content "$root/slide.log" -Tail 1) -ne 'done'){throw 'Slide test failed'}}finally{Pop-Location}
