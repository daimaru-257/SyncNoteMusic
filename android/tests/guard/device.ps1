#requires -Version 7
param([Parameter(Mandatory)][string]$Adb,[Parameter(Mandatory)][string]$Serial,[int]$Port=5037,[string]$Label='device',[string]$Suites='4310,439,432,433,434,426,427,428,restart,recent,extra,deep,loops,codec,uiextra,early,landscape',[string]$Dest='build/labresults')
$ErrorActionPreference='Stop'
if($Label -notmatch '^[\w-]+$'){throw 'Label'}
$folder=Join-Path $Dest $Label
New-Item -Type Directory -Path $folder -Force | Out-Null
function Invoke-LabDevice {
 $r=& $Adb -P $Port -s $Serial @args
 if($LASTEXITCODE){throw "ADB failure $($args[0]) $r"}
 $r
}
function Get-InstalledBuild {
 Invoke-LabDevice shell 'getprop ro.product.model; getprop ro.build.version.sdk; wm size; dumpsys package com.syncnote.music | grep -E "versionName=|lastUpdateTime="; pm path com.syncnote.music | sed s/package:// | xargs -r sha256sum | cut -c1-64'
}
$before=Get-InstalledBuild
$before|Set-Content "$folder/before.txt"
$failure=@()
foreach($group in @('storage','ui')){
 $storage=$group -eq 'storage'
 $suiteList=@($Suites.Split(',')|Where-Object {if($storage){$_ -in '432','433','434','439','4310','extra','deep','trace','loops','codec'}else{$_ -in '426','427','428','restart','recent','uiextra','early','landscape'}})
 if(!$suiteList.Count){continue}
 if($storage){$pkg='com.syncnote.labcheck410';$tag='SNStorage410';$activity='MainActivity';$apk='build/labstorage/build/StorageProbe.apk'}
 else{$pkg='com.syncnote.labui410';$tag='SNUI410';$activity='Probe';$apk='build/labui/qa.apk'}
 if(Invoke-LabDevice shell "pm list packages $pkg"){throw "Existing $pkg left intact"}
 $result=Invoke-LabDevice install -t $apk
 if($result -notcontains 'Success'){throw "$result"}
 try{
  (Get-FileHash $apk).Hash|Set-Content "$folder/$group.sha256"
  foreach($suite in $suiteList){
   if($suite -ne $suiteList[0]){
    if((Invoke-LabDevice shell "pm clear $pkg") -notcontains 'Success'){throw 'Test storage reset'}
   }
   $key=if($suite -eq 'uiextra'){'extra'}else{$suite}
   $log="$folder/$suite.log"
   $watch=[diagnostics.stopwatch]::StartNew()
   $all=@();$end=''
   for($step=0;$step -lt 20;$step++){
    if($step){Start-Sleep -Milliseconds 900;Invoke-LabDevice shell "am force-stop $pkg"|Out-Null}
    $when=Invoke-LabDevice shell 'date "+%m-%d %H:%M:%S.000"'
    $launch=Invoke-LabDevice shell "am start -W -n $pkg/.$activity --es suite $key"
    $androidPid=(Invoke-LabDevice shell "pidof $pkg" |Select-Object -First 1)
    if(!$androidPid -or $androidPid -notmatch '^\d+$'){throw "Cannot identify $pkg"}
    $end=''
    $captured=[Collections.Generic.List[string]]::new()
    do{
     Start-Sleep -Milliseconds 700
     $trace=@(Invoke-LabDevice shell "logcat -d -T '$when' --pid=$androidPid -v raw $($tag):I AndroidRuntime:E '*:S'")
     # A long mixer run can outlive the logcat ring buffer. This suite
     # emits a unique name per assertion. Retain early results while polling.
     if($suite -eq 'loops'){
      foreach($entry in $trace){if(!$captured.Contains($entry)){$captured.Add($entry)}}
      $trace=$captured.ToArray()
     }
     ($all+$trace)|Set-Content $log
     if($trace -cmatch '^(?:\d+ )?(?:FAIL\b|FATAL EXCEPTION|Uncaught )'){$end='FAIL';break}
     if($trace -match '^(?:\d+ )?DONE(?: @\d+)?$'){$end='DONE';break}
     if($trace -match 'AWAIT_RESTART|^READY '){$end='RESTART';break}
     if($watch.Elapsed.TotalSeconds -gt 185){$end='TIMEOUT';break}
    }while(!$end)
    $all+=$trace
    if($end -ne 'RESTART'){break}
   }
   if($all -cmatch '^BROKEN '){$end='FAIL'}
   "$Label $suite $end $(@($all -match '\bPASS\b').Count) checks in $([int]$watch.Elapsed.TotalSeconds)s"
   if($end -ne 'DONE'){$failure+=$suite;$all|Select-Object -Last 6}
  }
 }finally{
  Invoke-LabDevice shell "am force-stop $pkg"|Out-Null
  Invoke-LabDevice uninstall $pkg
  if(Invoke-LabDevice shell "pm list packages $pkg"){throw 'Cleanup failed'}
 }
}
$after=Get-InstalledBuild
$after|Set-Content "$folder/after.txt"
if(Compare-Object $before $after){throw 'Production build changed'}
if($failure.Count){throw "Incomplete suites $failure"}





