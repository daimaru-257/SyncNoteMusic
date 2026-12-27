param([switch]$Restart,[switch]$Regression,[switch]$Previous)
$ErrorActionPreference='Stop'
$src=Resolve-Path build/SyncNoteMusic-Android-4.2.8.apk
$base=Resolve-Path .
$dir='build/motion-device428'
New-Item -ItemType Directory -Force $dir,"$dir/assets","$dir/classes","$dir/dex"|Out-Null
Copy-Item tests/motion428/Probe.java $dir
$bridge=Get-Content tests/bridge.js -Raw -Encoding utf8
$bridge=$bridge.Split('async function test(){')[0]
$bridge=$bridge.Substring(0,$bridge.IndexOf("window.receive('state',{...data});"))+"window.receive('state',{...data});"+[Environment]::NewLine+"}};"+[Environment]::NewLine
$bridge=$bridge.Replace('chrome.webview.postMessage(s)','console.log(s)')
$suite=if($Restart -or $Regression){'tests/motion426'}elseif($Previous){'tests/motion427'}else{'tests/motion428'}
$probe=if($Restart){'restart.js'}else{'test.js'}
$bridge+=(Get-Content "$suite/$probe" -Raw -Encoding utf8)
Set-Content "$dir/assets/probe.js" -Value $bridge -Encoding utf8
node --check "$dir/assets/probe.js"
if($LASTEXITCODE){throw 'JS syntax'}
$z=[IO.Compression.ZipFile]::OpenRead($src)
try{[IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry("classes.dex"),(Join-Path (Resolve-Path "$dir") 'production.dex'),$true);foreach($entry in $z.Entries){if($entry.FullName -match '^assets/[a-z0-9_.-]+\.(js|css|html|png)$'){[IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path (Resolve-Path "$dir/assets") $entry.Name),$true)}}}finally{$z.Dispose()}
$html=Get-Content "$dir/assets/index.html" -Raw -Encoding utf8
$html.Replace('<script src="lyrics.js">','<script src="probe.js"></script><script src="lyrics.js">')|Set-Content -Encoding utf8 "$dir/assets/index.html"
Set-Location $dir
'<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.syncnote.motionqa428" android:versionCode="1" android:versionName="4.2.8-test"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/><application android:allowBackup="false" android:theme="@android:style/Theme.Material.NoActionBar" android:label="SyncNote UI Test"><provider android:name=".Probe$Fixture" android:authorities="com.syncnote.motionqa428.fixture" android:exported="false"/><activity android:name=".Probe" android:exported="true" /></application></manifest>'|Set-Content AndroidManifest.xml -Encoding utf8
$env:Path="$env:JAVA_HOME/bin;$env:Path"
function Invoke-QATool([string]$path){& $path @args;if($LASTEXITCODE){throw "QA build failed $path"}}
$tools=$env:ANDROID_BUILD_TOOLS
Invoke-QATool "$tools/aapt2.exe" link -I $env:ANDROID_JAR --manifest AndroidManifest.xml -A assets -o unsigned.apk
Invoke-QATool javac -source 8 -target 8 -encoding UTF-8 -bootclasspath $env:ANDROID_JAR -d classes Probe.java
Invoke-QATool jar cf code.jar -C classes .
Invoke-QATool java -cp "$tools/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $env:ANDROID_JAR --output dex code.jar
$zip=[IO.Compression.ZipFile]::Open((Resolve-Path unsigned.apk).Path,'Update')
try{[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path dex/classes.dex).Path,'classes.dex');[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path production.dex).Path,'classes2.dex')}finally{$zip.Dispose()}
Invoke-QATool "$tools/zipalign.exe" -f 4 unsigned.apk aligned.apk
if(!(Test-Path localqa.p12)){Invoke-QATool keytool -genkeypair -alias localqa -dname 'CN=Temporary local UI check' -keyalg RSA -keysize 2048 -validity 14 -storetype PKCS12 -keystore localqa.p12 -storepass android}
Invoke-QATool java -jar "$tools/lib/apksigner.jar" sign --ks localqa.p12 --ks-pass pass:android --out qa.apk aligned.apk
Get-FileHash $src
Set-Location $base

