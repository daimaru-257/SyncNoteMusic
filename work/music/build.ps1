$ErrorActionPreference="Stop"
Push-Location -LiteralPath $PSScriptRoot
try {
 $sdk="..\webview\lib\net462"
 $core="$sdk\Microsoft.Web.WebView2.Core.dll"
 $forms="$sdk\Microsoft.Web.WebView2.WinForms.dll"
 $loader="..\webview\runtimes\win-x64\native\WebView2Loader.dll"
 node build.cjs
 if ($LASTEXITCODE -ne 0){throw 'Embedding failed'}
 & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:..\..\outputs\SyncNoteMusic-2.7.0.exe /win32icon:..\SyncNote.ico /win32manifest:..\SyncNote.manifest /reference:System.Net.Http.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll "/reference:$core" "/reference:$forms" "/resource:$core,Microsoft.Web.WebView2.Core.dll" "/resource:$forms,Microsoft.Web.WebView2.WinForms.dll" "/resource:$loader,WebView2Loader.dll" "/resource:player.html,SyncNote.html" /resource:albums.png,albums.png /resource:sea.png,sea.png /resource:..\lake.png,lake.png Music.cs Library.cs Test.cs Link.cs
 if ($LASTEXITCODE -ne 0){throw 'Compilation failed'}
 Get-Item ..\..\outputs\SyncNoteMusic-2.7.0.exe | Select-Object Name,Length,LastWriteTime
}finally{Pop-Location}

