param([Parameter(Mandatory=$true)][string]$File)
$ErrorActionPreference='Stop'
$certs=@(Get-ChildItem Cert:\CurrentUser\My,Cert:\LocalMachine\My -CodeSigningCert | Where-Object { $_.Thumbprint -eq $env:SYNCNOTE_SIGN_CERT -and $_.HasPrivateKey -and $_.NotBefore -le (Get-Date) -and $_.NotAfter -gt (Get-Date) })
if($certs.Count -ne 1){throw 'Set SYNCNOTE_SIGN_CERT to one installed and valid code-signing certificate thumbprint.'}
$signature=@{FilePath=(Resolve-Path -LiteralPath $File).Path;Certificate=$certs[0];HashAlgorithm='SHA256';IncludeChain='NotRoot'}
if($env:SYNCNOTE_TIMESTAMP){$signature.TimestampServer=$env:SYNCNOTE_TIMESTAMP}
$result=Set-AuthenticodeSignature @signature
$readback=Get-AuthenticodeSignature -LiteralPath $signature.FilePath
if($result.Status -ne 'Valid' -or $readback.Status -ne 'Valid' -or $readback.SignerCertificate.Thumbprint -ne $certs[0].Thumbprint){throw "Signature validation failed $($readback.Status)"}
Write-Output "Verified Authenticode $File"
