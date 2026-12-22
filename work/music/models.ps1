$source=Join-Path (Split-Path $PSScriptRoot -Parent) 'separation'
$packed=Join-Path $source 'models.zip'
New-Item -ItemType Directory -Force -Path $source|Out-Null
function Get-SyncNoteDependency($name,$uri,$expected) {
 $file=Join-Path $source $name
 if(!(Test-Path -LiteralPath $file)){Invoke-WebRequest -UseBasicParsing -Uri $uri -OutFile $file}
 if((Get-FileHash -LiteralPath $file).Hash -ne $expected){throw "Incorrect package hash for $name"}
}
Get-SyncNoteDependency 'runtime.zip' 'https://api.nuget.org/v3-flatcontainer/org.k2fsa.sherpa.onnx.runtime.win-x64/1.13.3/org.k2fsa.sherpa.onnx.runtime.win-x64.1.13.3.nupkg' '66C296CBEB57A428353509A5E9E0DE941F71D3D66ECA994D47627F0D74043322'
Get-SyncNoteDependency 'stems.tar.bz2' 'https://github.com/k2-fsa/sherpa-onnx/releases/download/source-separation-models/sherpa-onnx-spleeter-2stems-fp16.tar.bz2' 'D54561979BD2E08A51E7DBD99AC36BB47564E089EEFD403636DBCA93E811BBA2'
if(!(Test-Path $packed) -or (Get-Item $packed).LastWriteTime -lt (Get-Item $PSCommandPath).LastWriteTime){
 Expand-Archive -LiteralPath "$source/runtime.zip" -DestinationPath "$source/runtime" -Force
 tar.exe -xf "$source/stems.tar.bz2" -C $source
 if($LASTEXITCODE -ne 0){throw 'Could not extract model'}
 Compress-Archive -Path "$source/runtime/runtimes/win-x64/native/*.dll","$source/sherpa-onnx-spleeter-2stems-fp16/*.onnx" -DestinationPath $packed -Force
}
