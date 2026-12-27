#requires -Version 7
param([Parameter(Mandatory)][string]$Adb,[Parameter(Mandatory)][string]$Serial,[int]$Port=5037,[string]$Label='device',[string]$Dest='build/labresults')
$ErrorActionPreference='Stop'
if($Label -notmatch '^[\w-]+$'){throw 'Label'}
$folder=Join-Path $Dest $Label
New-Item -ItemType Directory -Path $folder -Force | Out-Null
function Invoke-ExternalTest {
 $r=& $Adb -P $Port -s $Serial @args
 if($LASTEXITCODE){throw "ADB $($args[0]) $r"}
 $r
}
function Get-AppStamp {
 Invoke-ExternalTest shell 'getprop ro.product.model; getprop ro.build.version.sdk; wm size; dumpsys package com.syncnote.music | grep -E "versionName=|lastUpdateTime="; pm path com.syncnote.music | sed s/package:// | xargs -r sha256sum | cut -c1-64'
}
$before=Get-AppStamp
$before|Set-Content "$folder/before.txt"
$target='com.syncnote.labcheck410'
$provider='com.syncnote.labui410'
$owned=@()
try{
 foreach($pkg in $target,$provider){
  if(Invoke-ExternalTest shell "pm list packages $pkg"){throw "Existing $pkg left intact"}
  if($pkg -eq $target){$key='storage';$apk='build/labstorage/build/StorageProbe.apk'}else{$key='ui';$apk='build/labui/qa.apk'}
  if((Invoke-ExternalTest install -t $apk) -notcontains 'Success'){throw "install $pkg"}
  $owned+=$pkg
  (Get-FileHash $apk).Hash|Set-Content "$folder/$key.sha256"
 }
 $start=Invoke-ExternalTest shell 'date "+%m-%d %H:%M:%S.000"'
 Invoke-ExternalTest shell "am start -W -n $provider/.Probe --es suite external" |Out-Null
 for($i=0;$i -lt 45;$i++){
  Start-Sleep -Milliseconds 800
  $trace=Invoke-ExternalTest shell "logcat -T '$start' -d -v raw SNUI410:I SNStorage410:I '*:S'"
  $trace|Set-Content "$folder/external.log"
  if($trace -match '^FAIL '){throw 'external'}
  if($trace -match '^DONE$'){break}
 }
 if($trace -notcontains 'DONE'){throw 'No end marker'}
 $trace|Select-Object -Last 3
}finally{
 foreach($pkg in $owned){Invoke-ExternalTest uninstall $pkg}
 $after=Get-AppStamp
 $after|Set-Content "$folder/after.txt"
 if(Compare-Object $before $after){throw 'Production build changed'}
}
