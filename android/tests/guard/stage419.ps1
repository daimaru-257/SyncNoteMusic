param([string]$Apk,[switch]$Live)
$ErrorActionPreference='Stop'
$base=Resolve-Path .
$dir='build/stage419'
New-Item -ItemType Directory -Force $dir,"$dir/assets","$dir/classes","$dir/dex"|Out-Null
if($Live){Copy-Item app/src/main/assets/* "$dir/assets"}else{
 $z=[IO.Compression.ZipFile]::OpenRead((Resolve-Path $Apk))
 try{foreach($e in $z.Entries){if($e.FullName -match '^assets/[a-z0-9_.-]+\.(js|css|html|png)$'){[IO.Compression.ZipFileExtensions]::ExtractToFile($e,(Join-Path (Resolve-Path "$dir/assets") $e.Name),$true)}}}finally{$z.Dispose()}
}
$head=(Get-Content tests/guard/frame.js.txt -Raw).Split(' const rail=')[0].Replace("chrome.webview.postMessage(s)","console.log(s)")
($head+(Get-Content tests/guard/stage419.js -Raw)+"}catch(e){log('FAIL '+e.message+' '+e.stack)}}})();")|Set-Content "$dir/assets/probe.js" -Encoding utf8NoBOM
node --check "$dir/assets/probe.js";if($LASTEXITCODE){throw "probe syntax"}
(Get-Content "$dir/assets/index.html" -Raw).Replace('<script src="lyrics.js">','<script src="probe.js"></script><script src="lyrics.js">')|Set-Content "$dir/assets/index.html" -Encoding utf8NoBOM
Copy-Item tests/guard/Probe419.java.txt "$dir/Probe.java"
Set-Location $dir
'<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.syncnote.stage419" android:versionCode="1"><uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/><application android:allowBackup="false" android:theme="@android:style/Theme.Material.NoActionBar" android:label="SyncNote 419 QA"><activity android:name=".Probe" android:configChanges="orientation|screenSize|smallestScreenSize|keyboardHidden" android:exported="true"/></application></manifest>'|Set-Content AndroidManifest.xml -Encoding utf8NoBOM
$env:Path="$env:JAVA_HOME/bin;$env:Path"
function Invoke-QATool([string]$path){& $path @args;if($LASTEXITCODE){throw "QA build failed $path"}}
$tools=$env:ANDROID_BUILD_TOOLS
Invoke-QATool "$tools/aapt2.exe" link -I $env:ANDROID_JAR --manifest AndroidManifest.xml -A assets -o unsigned.apk
Invoke-QATool javac --release 8 -encoding UTF-8 -classpath $env:ANDROID_JAR -d classes Probe.java
Invoke-QATool jar cf code.jar -C classes .
Invoke-QATool java -cp "$tools/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $env:ANDROID_JAR --output dex code.jar
$zip=[IO.Compression.ZipFile]::Open((Resolve-Path unsigned.apk).Path,'Update')
try{[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path dex/classes.dex).Path,'classes.dex')}finally{$zip.Dispose()}
Invoke-QATool "$tools/zipalign.exe" -f 4 unsigned.apk aligned.apk
if(!(Test-Path localqa.p12)){Invoke-QATool keytool -genkeypair -alias localqa -dname 'CN=Temporary local UI check' -keyalg RSA -keysize 2048 -validity 14 -storetype PKCS12 -keystore localqa.p12 -storepass android}
Invoke-QATool java -jar "$tools/lib/apksigner.jar" sign --ks localqa.p12 --ks-pass pass:android --out qa.apk aligned.apk

Set-Location $base



