param([switch]$CompileOnly)
$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try{
 $sdk=if($env:ANDROID_SDK_ROOT){$env:ANDROID_SDK_ROOT}else{$env:ANDROID_HOME}
 $tools=if($env:ANDROID_BUILD_TOOLS){$env:ANDROID_BUILD_TOOLS}else{"$sdk\build-tools\35.0.1"}
 $jar=if($env:ANDROID_JAR){$env:ANDROID_JAR}else{"$sdk\platforms\android-35\android.jar"}
 $java="$env:JAVA_HOME\bin"
 $src='app\src\main'
 $build='build'
 $dest='build\SyncNoteMusic-Android-4.3.18.apk'
 function Invoke-BuildTool([string]$Tool){
  & $Tool @args
  if($LASTEXITCODE -ne 0){throw "Failed: $Tool (exit $LASTEXITCODE)"}
 }
 foreach($p in @("$java\javac.exe","$tools\aapt2.exe",$jar)){if(!(Test-Path -LiteralPath $p)){throw "Missing $p"}}
 New-Item -Type Directory -Path build,build\assets -Force|Out-Null
 if(!(Test-Path build\assets\demo5.wav) -or (Get-Item demo\composer.js).LastWriteTime -gt (Get-Item build\assets\demo5.wav).LastWriteTime -or (Get-Item demo\render.cjs).LastWriteTime -gt (Get-Item build\assets\demo5.wav).LastWriteTime){Invoke-BuildTool node demo/render.cjs}
 # The Android host serves only explicitly allowed local WebView assets.
 $hostSource=Get-Content "$src/java/com/syncnote/music/MainActivity.java" -Raw
 $allowed=[regex]::Match($hostSource,'p\.matches\("/\(index[^"]+').Value.Replace('\\.','.')
 $html=Get-Content "$src/assets/index.html" -Raw
 foreach($match in [regex]::Matches($html,'(?:src|href)="([a-z0-9.-]+\.(?:css|js))"')){
  $asset=$match.Groups[1].Value
  if(!$allowed.Contains($asset) -or !(Test-Path -LiteralPath "$src/assets/$asset")){throw "Missing WebView asset access: $asset"}
 }
 Copy-Item "$src\assets\*" build\assets -Force
 $job="build\stage-"+[guid]::NewGuid().ToString('N')
 New-Item -Type Directory -Path "$job\classes","$job\dex","$job\gen" -Force|Out-Null
 Invoke-BuildTool "$tools\aapt2.exe" compile --dir "$src\res" -o "$job\res.zip"
 Invoke-BuildTool "$tools\aapt2.exe" link -I $jar --manifest "$src\AndroidManifest.xml" --java "$job\gen" -A "build\assets" -0 wav -o "$job\base.apk" "$job\res.zip"
 $files=@(Get-ChildItem "$src\java","$job\gen" -Recurse -File -Filter *.java | ForEach-Object {$_.FullName})
 Invoke-BuildTool "$java\javac.exe" -source 8 -target 8 -encoding UTF-8 -bootclasspath "$jar;$tools\core-lambda-stubs.jar" -d "$job\classes" @files
 if($CompileOnly){return}
 Invoke-BuildTool "$java\jar.exe" cf "$job\code.jar" -C "$job\classes" .
 Invoke-BuildTool "$java\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib $jar --output "$job\dex" "$job\code.jar"
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::Open((Resolve-Path "$job\base.apk").Path,'Update')
 try{[void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path "$job\dex\classes.dex").Path,'classes.dex')}finally{$zip.Dispose()}
 Invoke-BuildTool "$tools\zipalign.exe" -f -p 4 "$job\base.apk" "$job\aligned.apk"
 $keys=if($env:SYNCNOTE_KEY_DIR){$env:SYNCNOTE_KEY_DIR}else{"$PSScriptRoot\build\private"}
 New-Item -Type Directory -Force -Path $keys|Out-Null
 $ks=Join-Path $keys 'syncnote.p12';$pass=Join-Path $keys 'sign.pass'
 if(!(Test-Path $ks)){
  if(!(Test-Path $pass)){
   $bytes=New-Object byte[] 36
   $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
   try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
   [IO.File]::WriteAllText($pass,[Convert]::ToBase64String($bytes),[Text.Encoding]::ASCII)
  }
  Invoke-BuildTool "$java\keytool.exe" -genkeypair -alias syncnote -dname 'CN=SyncNote Music Android' -keyalg RSA -keysize 3072 -validity 10950 -storetype PKCS12 -keystore $ks '-storepass:file' $pass
 }
 Invoke-BuildTool "$java\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks $ks --ks-key-alias syncnote --ks-pass "file:$pass" --v4-signing-enabled false --out $dest "$job\aligned.apk"
 Invoke-BuildTool "$java\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose --print-certs $dest
 Invoke-BuildTool "$tools\zipalign.exe" -c -p 4 $dest
 Get-FileHash $dest
}finally{Pop-Location}
