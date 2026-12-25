#requires -Version 7.0
param(
 [Parameter(Mandatory=$true)][string]$Project,
 [Parameter(Mandatory=$true)][string]$Apk,
 [string]$Preview,
 [string]$Jdk=$env:JAVA_HOME
)
$ErrorActionPreference='Stop'
$projectRoot=(Resolve-Path -LiteralPath $Project).Path
$apkFile=(Resolve-Path -LiteralPath $Apk).Path
if(!$Preview){$Preview=Join-Path $projectRoot 'build/regress364'}
$toolsRoot=(Resolve-Path -LiteralPath $Preview).Path
if(!$Jdk){throw 'Pass -Jdk with a JDK 17+ folder.'}
$javaRoot=(Resolve-Path -LiteralPath $Jdk).Path
$native=Join-Path $projectRoot 'app/src/main/java/com/syncnote/music'
$root=Join-Path $projectRoot ('build/baseline-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
$results=@()
$hash=(Get-FileHash -LiteralPath $apkFile).Hash
$javaLog=Join-Path $root 'native.txt'
& "$javaRoot/bin/javac.exe" -encoding UTF-8 -d $root "$native/LyricInput.java" "$native/BackupExport.java" "$native/MixPlan.java" "$PSScriptRoot/NativeCheck.java"
if($LASTEXITCODE){throw 'Native check did not compile'}
& "$javaRoot/bin/java.exe" '-Dfile.encoding=UTF-8' -cp $root com.syncnote.music.NativeCheck "$PSScriptRoot/fixtures" > $javaLog
if($LASTEXITCODE){throw 'Native check failed'}
$javaMix=(Get-Content $javaLog | Where-Object {$_.StartsWith('MIX ')})
$allLines=@(Get-Content $javaLog)
$fixtures=@{}
foreach($file in Get-ChildItem "$PSScriptRoot/fixtures" -File){
 $fixtures[$file.Name]=(Get-Content -LiteralPath $file.FullName -Raw).Trim().Replace("`r","")
}
$frame="window.stabilityFixtures="+($fixtures|ConvertTo-Json -Compress)+";`n"+(Get-Content "$PSScriptRoot/Harness.js" -Raw)
foreach($testCase in @('Known','Extra','Round','Sweep')){
 $testRoot=Join-Path $root $testCase
 $assets=Join-Path $testRoot 'app/src/main/assets'
 $work=Join-Path $testRoot 'build/reg'
 New-Item -ItemType Directory -Path $assets,$work,"$testRoot/tests"|Out-Null
 $archive=[IO.Compression.ZipFile]::OpenRead($apkFile)
 try{
  foreach($entry in $archive.Entries){
   if($entry.FullName -notmatch '^assets/[a-z0-9_.-]+\.(js|css|html|png)$'){continue}
   $target=Join-Path $assets $entry.Name
   [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$target)
   $source=Join-Path "$projectRoot/app/src/main/assets" $entry.Name
   if((Get-FileHash -LiteralPath $source).Hash -ne (Get-FileHash -LiteralPath $target).Hash){throw "APK / source mismatch $source"}
  }
 }finally{$archive.Dispose()}
 $runFrame=$frame
 if($testCase -eq 'Round'){$runFrame="window.recoveredState="+(Get-Content "$root/recovered.json" -Raw)+";`n"+$frame}
 $runFrame.Replace('// INSERT_TESTS',(Get-Content "$PSScriptRoot/$testCase.js" -Raw))|Set-Content "$testRoot/tests/bridge.js" -Encoding utf8NoBOM
 Copy-Item "$toolsRoot/*.dll","$toolsRoot/preview.exe" -Destination $work
 Push-Location -LiteralPath $work
 try{
  & ./preview.exe > result.txt 2> err.txt
  $code=$LASTEXITCODE
  $out=Get-Content result.txt
  if($code -or $out[-1] -ne 'done' -or $out -match '^(FAIL|ERROR) '){throw "Incomplete run $testCase. Inspect $work"}
  if($testCase -eq 'Extra'){
   $snapshot=@($out|Where-Object {$_.StartsWith('SNAPSHOT ')})
   if($snapshot.Count -ne 1){throw 'Missing backup snapshot'}
   $snapshot[0].Substring(9)|Set-Content "$root/state.json" -Encoding utf8NoBOM -NoNewline
   & "$javaRoot/bin/java.exe" -cp $root com.syncnote.music.NativeCheck archive $root
   if($LASTEXITCODE){throw 'Backup archive comparison failed'}
   $webMix=($out|Where-Object {$_.StartsWith('MIX ')})
   if(!$webMix -or $webMix -ne $javaMix){throw 'Crossfade mismatch'}
  }
  $allLines+=$out
 }finally{Pop-Location}
}
$results=@($allLines | Where-Object {$_.StartsWith('RESULT ')} | ForEach-Object {$_.Substring(7)|ConvertFrom-Json})
$grid=@($allLines | Where-Object {$_.StartsWith('GRID ')} | ForEach-Object {$_.Substring(5)|ConvertFrom-Json})
if($results.Count -ne 66 -or $grid.Count -ne 40){throw 'Missing measurements'}
$sweep=@($allLines|Where-Object {$_.StartsWith('CASE stats ')})
if($sweep.Count -ne 1){throw 'Missing sweep output'}
$stats=($sweep[0].Substring(11)|ConvertFrom-Json)
if(($results|Where-Object {!$_.pass}).Count -gt 0){Write-Output 'Review observations in results.json'}
Write-Output $sweep[0]
$summary=[ordered]@{apkSha256=$hash;sweep=$stats;observations=$results;roundTrip=$grid;mixComparisons=($javaMix.Substring(4)|ConvertFrom-Json).Count}
$summary|ConvertTo-Json -Depth 12|Set-Content "$root/results.json" -Encoding utf8
$results | Where-Object {!$_.pass} | ForEach-Object {"Review $($_.issue)"}
$grid | Where-Object {!$_[2]} | ForEach-Object {"Review grid $($_[0]) / $($_[1])"}
"Saved $root/results.json"
if(($results | Where-Object {!$_.pass}) -or ($grid | Where-Object {!$_[2]}) -or
   $stats.last.explicitOK -ne 100 -or $stats.last.implicitOK -ne 100 -or $stats.blank.blocked -ne 20 -or
   $stats.moves.overlappingOK -ne 15 -or $stats.moves.separateOK -ne 10 -or $stats.duration.same -ne 20 -or
   $stats.who.blocked -ne 6 -or $stats.boundary.ok -ne 20 -or $summary.mixComparisons -ne 630){
 throw 'Regression detected. Inspect results.json'
}


