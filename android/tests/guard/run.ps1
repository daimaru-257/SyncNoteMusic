#requires -Version 7
param([string]$WebView=$env:WEBVIEW2_SDK,[string]$Apk,[switch]$Full,[switch]$RequireCoverage)
$ErrorActionPreference='Stop'
if($RequireCoverage){$Full=$true}
if($Full -and (!$Apk -or !$env:JAVA_HOME)){throw 'Full validation needs -Apk and JAVA_HOME.'}
$project=(Resolve-Path "$PSScriptRoot/../..").Path
$root="$project\build\guard-$([guid]::NewGuid().ToString('N').Substring(0,8))"
$bin=(Join-Path $root "build/reg")
$assets="$root/app/src/main/assets"
New-Item -Type Directory -Path $bin,$assets,"$root/tests"|Out-Null
if(!$WebView){throw 'Set WEBVIEW2_SDK to an extracted Microsoft.Web.WebView2 SDK.'}
Copy-Item "$WebView/lib/net462/Microsoft.Web.WebView2.Core.dll","$WebView/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$WebView/runtimes/win-x64/native/WebView2Loader.dll" -Destination $bin
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /target:exe "/out:$bin\preview.exe" "/r:$bin\Microsoft.Web.WebView2.Core.dll" "/r:$bin\Microsoft.Web.WebView2.WinForms.dll" "$project\tests\Preview.cs"
if($LASTEXITCODE){throw 'csc'}
if($Apk){
 $z=[IO.Compression.ZipFile]::OpenRead((Resolve-Path $Apk))
 try{foreach($entry in $z.Entries){if($entry.FullName -match '^assets/[\w.\-]+\.(html|css|js|png)$'){[IO.Compression.ZipFileExtensions]::ExtractToFile($entry,"$assets/$($entry.Name)")}}}finally{$z.Dispose()}
 (Get-FileHash $Apk).Hash|Set-Content "$root/apk.sha256"
}else{Copy-Item "$project/app/src/main/assets/*" $assets}
function Read-GuardText($file){Get-Content -LiteralPath "$PSScriptRoot/$file" -Raw}
$frame=Read-GuardText 'frame.js.txt'
$body=(Read-GuardText 'cases.js.txt').Replace('// LIST FIXTURE',(Read-GuardText 'list.js.txt'))
$end="log('done');}catch(e){log('FAIL '+e.stack)}}})();"
$prior=(Read-GuardText '../device4310.js').Replace('isDemo(song)&&nativeRecords','loaded&&nativeRecords')
$hook=@'
Android.qaFolder=path=>path.slice(0,path.lastIndexOf('/')).replace(/^primary:/i,'내장 저장소/').replace(':','/');
const postBefore=Android.post;Android.post=x=>{if(JSON.parse(x).op!=='stamp')postBefore(x)};
Android.qaLog=x=>{log(x);if(x.endsWith(' DONE')||x.includes(' FAIL '))finish()};
let finish;const complete=new Promise(resolve=>finish=resolve);
'@
$suites=[ordered]@{recent=$frame+$body+$end;prior=$frame+$hook+";"+$prior+";await complete;"+$end}
if($Full){$suites['legacy']=Read-GuardText '../bridge.js'}
"Workspace $root"
$failed=$false
foreach($item in $suites.GetEnumerator()){
 $name=$item.Key
 $item.Value|Set-Content "$root/tests/bridge.js" -Encoding utf8NoBOM
 Push-Location $bin
 try{
  & ./preview.exe > "$root/$name.log" 2> "$root/$name.err"
  $code=$LASTEXITCODE
 }finally{Pop-Location}
 $rows=@(Get-Content "$root/$name.log")
 $errors=@($rows -match '^(FAIL|ERROR|4310 FAIL|BROKEN)')
 $count=@($rows -match '^(PASS |4310 PASS )').Count
 "$name passed $count"
 $errors
 if($code -or $rows[-1] -ne 'done' -or $errors.Count -or ($name -eq 'prior' -and $count -ne 33) -or ($name -eq 'recent' -and $count -ne 55) -or ($name -eq 'legacy' -and $count -lt 1207)){
  $failed=$true; Get-Content "$root/$name.err"; $rows|Select-Object -Last 3
 }
}
if($failed){throw "Check failed. Inspect $root"}
if($Full){
 foreach($n in 'lyric-check','cue-overlap','remaining-time','records430','records431','records432','records433','records434'){
  & node "$project/tests/$n.js" $assets | Tee-Object -FilePath "$root/$n.log"
  if($LASTEXITCODE){throw "Failed $n"}
 }
 $out=& "$project/tests/stability/run.ps1" -Project $project -Apk $Apk -Preview $bin
 $out
 $saved=@($out|Where-Object {$_ -match '^Saved .+results.json$'})
 if($saved.Count -ne 1){throw 'Missing stability results'}
 Copy-Item -LiteralPath $saved[0].Substring(6) -Destination "$root/stability.json"
 & node "$PSScriptRoot/coverage.cjs" $root "$root/stability.json"
 if($LASTEXITCODE){throw 'Coverage check failed'}
 $remaining=@((Get-Content "$root/coverage.json" -Raw|ConvertFrom-Json)|Where-Object {!$_.checks.Count})
 if($remaining.Count){
  Write-Warning "$($remaining.Count) cases still require independent verification. Do not release."
  if($RequireCoverage){throw 'Release blocked by missing checks.'}
 }
}

