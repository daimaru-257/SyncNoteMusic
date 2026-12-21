$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $version = '1.0.4402.50'
    $zip = "work/webview-$version.zip"
    $expected = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
    if (-not (Test-Path -LiteralPath $zip)) {
        $url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
        Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    }
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $expected) {
        throw 'WebView2 package checksum mismatch. Check the local package before continuing.'
    }
    Expand-Archive -LiteralPath $zip -DestinationPath work/webview -Force
    New-Item -ItemType Directory -Path outputs -Force | Out-Null
    & .\work\music\build.ps1
} finally {
    Pop-Location
}
