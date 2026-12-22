$ErrorActionPreference="Stop"
Push-Location -LiteralPath $PSScriptRoot
try {
 $sdk="..\webview\lib\net462"
 $core="$sdk\Microsoft.Web.WebView2.Core.dll"
 $forms="$sdk\Microsoft.Web.WebView2.WinForms.dll"
 $loader="..\webview\runtimes\win-x64\native\WebView2Loader.dll"
 $tag=$env:SYNCNOTE_TAGLIB
 if(!$tag){
   if(!(Test-Path ../taglib.zip)){Invoke-WebRequest -UseBasicParsing -Uri 'https://api.nuget.org/v3-flatcontainer/taglibsharp/2.3.0/taglibsharp.2.3.0.nupkg' -OutFile ../taglib.zip}
   if((Get-FileHash ../taglib.zip).Hash -ne '3C3F5B55988F69E0BC84DC760FEB8351FEF4D5C09A322D88462E683D334DFBFC'){throw 'TagLibSharp checksum mismatch'}
   Expand-Archive ../taglib.zip -DestinationPath ../taglib -Force
   $tag='../taglib/lib/net462/TagLibSharp.dll'
 }
 . ./models.ps1
 node build.cjs
 if ($LASTEXITCODE -ne 0){throw 'Embedding failed'}
 & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:..\..\outputs\SyncNoteMusic-4.0.0.exe /win32icon:..\SyncNote.ico /win32manifest:..\SyncNote.manifest /reference:System.Net.Http.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll "/reference:$core" "/reference:$forms" "/resource:$core,Microsoft.Web.WebView2.Core.dll" "/resource:$forms,Microsoft.Web.WebView2.WinForms.dll" "/resource:$loader,WebView2Loader.dll" "/resource:player.html,SyncNote.html" /resource:albums.png,albums.png /resource:sea.png,sea.png /resource:..\lake.png,lake.png "/reference:$tag" "/resource:$tag,TagLibSharp.dll" "/resource:$packed,stems.zip" /reference:System.IO.Compression.dll /reference:Microsoft.CSharp.dll Desktop40.cs Shell40.cs Catalog40.cs Library35.cs Package35.cs Windows34.cs Output31.cs Separation.cs Music.cs Library.cs Test.cs Link.cs Desktop.cs Manage.cs Updates.cs
 if ($LASTEXITCODE -ne 0){throw 'Compilation failed'}
 if($env:SYNCNOTE_SIGN_CERT){& .\sign40.ps1 -File ..\..\outputs\SyncNoteMusic-4.0.0.exe}
 & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:..\..\outputs\SyncNoteMusic-4.0.0-Setup.exe /win32icon:..\SyncNote.ico /win32manifest:..\SyncNote.manifest /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:Microsoft.CSharp.dll /resource:..\..\outputs\SyncNoteMusic-4.0.0.exe,player.exe Shell40.cs Setup40.cs
 if($LASTEXITCODE -ne 0){throw 'Setup compilation failed'}
 if($env:SYNCNOTE_SIGN_CERT){& .\sign40.ps1 -File ..\..\outputs\SyncNoteMusic-4.0.0-Setup.exe}
 Get-Item ..\..\outputs\SyncNoteMusic-4.0.0.exe | Select-Object Name,Length,LastWriteTime
}finally{Pop-Location}

