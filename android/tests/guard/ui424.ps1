$ErrorActionPreference="Stop"
$folder=Join-Path $PSScriptRoot ("../../build/viewport-"+[guid]::NewGuid().ToString("N").Substring(0,8))
New-Item -Type Directory -Path $folder -Force|Out-Null
Push-Location $folder
try{
$a='../../app/src/main/assets'
New-Item -ItemType Directory -Force check|Out-Null;Copy-Item "$a/*" check -Force;Copy-Item "$PSScriptRoot/ui424.js" check/verify.js -Force;
'localStorage.clear();window.calls=[];window.Android={post(text){window.calls.push(JSON.parse(text))},cueAt(){}};window.onerror=(m,s,l)=>document.body.dataset.error=m+" "+s.split("/").pop()+":"+l;' |Set-Content check/bridge.js;
(Get-Content "$a/index.html" -Raw).Replace('<script src="lyrics.js">','<script src="bridge.js"></script><script src="verify.js"></script><script src="lyrics.js">')|Set-Content check/index.html;$edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
$url=([uri](Resolve-Path check/index.html).Path).AbsoluteUri
$arguments=@('--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--disable-sync','--disable-gpu','--no-default-browser-check',("--user-data-dir="+$pwd.Path+"/testprofile"),'--allow-file-access-from-files','--virtual-time-budget=1900')
function Test-Viewport($suffix){
 $url=([uri](Resolve-Path check/index.html).Path).AbsoluteUri+$suffix;
@"
<!doctype html><meta charset=utf-8><style>body{margin:0;background:#dde1eb} iframe{display:block;border:0;float:left;margin-right:12px}pre{position:fixed;bottom:0;display:none}</style><pre id=summary></pre><script>for(let [w,h] of [[390,844],[320,640],[500,316],[568,320],[823,411],[1200,800]]){let f=document.createElement('iframe');f.width=w;f.height=h;f.src='$url';document.body.append(f);setTimeout(()=>{let d=f.contentDocument;document.getElementById('summary').textContent+=w+' '+d.querySelector('#result')?.textContent+' '+(d.body.dataset.error||'')+' / '},1550)}</script>
"@ | Set-Content frame.html
$frames=([uri](Resolve-Path frame.html).Path).AbsoluteUri
& $edge @arguments '--window-size=1250,930' '--dump-dom' $frames 2>framelog.txt|Set-Content frameout.txt
[regex]::Match((Get-Content frameout.txt -Raw),'id="summary">[^<]*').Value
}

$results=@(Test-Viewport '';Test-Viewport '#album')
$results
if(($results -join ' ') -match 'FAIL-' -or [regex]::Matches($results[0],' DONE').Count -ne 6 -or [regex]::Matches($results[1],' album ').Count -ne 6){throw 'Review UI results'}
}finally{Pop-Location}

