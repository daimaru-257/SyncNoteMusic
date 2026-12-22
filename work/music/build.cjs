const fs=require('node:fs');
process.chdir(__dirname);
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),img=p=>fs.readFileSync(p).toString('base64');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const license=['LICENSE.txt','NOTICE.txt'].map(p=>read('../webview/'+p)).join('\n\n')+'\n\nTagLibSharp 2.3.0 · Copyright (c) 2006-2007 Brian Nickel, (c) 2009-2020 Other contributors · https://github.com/mono/taglib-sharp\n'+read('TagLib-LICENSE.txt')+['Onnx','Onnx-Notices','Sherpa','Spleeter'].map(p=>'\n\n'+p+'\n'+read(p+'-LICENSE.txt')).join('');
let html=read('index.html').replace('<body>',()=>'<body data-screen="library" data-skin="light">\n'+read('app.html')+read('lab30.html')+read('suite31.html')+read('hub32.html')+read('play34.html')+read('vault35.html')+read('system40.html'))
 .replace('img-src data:; media-src blob:; connect-src \'none\'',"img-src data: 'self'; media-src blob:; connect-src 'self'")
 .replace('<div class="brand">','<button id="editorBack" class="bare" data-icon="left" title="플레이어로 돌아가기">돌아가기</button><div class="brand">')
 .replace('<footer><button id="example"',()=>'<details style="margin-top:16px;color:#bcb7cf"><summary style="cursor:pointer">구성 요소 및 음원 분리 모델 라이선스</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px">'+esc(license)+'</pre></details><footer><button id="example"')
 .replace('음원과 LRC, SRT, VTT 파일을 창에 함께 끌어 놓거나 각각 열어 주세요.', '폴더 추가 또는 음원 추가를 눌러 보관함을 만듭니다. 앨범 또는 곡을 눌러 재생하고 오른쪽 표지를 눌러 감상 화면으로 전환하세요. 음원과 이름이 같은 LRC, SRT, VTT, TTML, ASS, YRC는 자동으로 불러옵니다. 음원과 가사를 함께 끌어 놓을 수도 있습니다.')
 .replace('수정한 시간을 반영해 새 LRC 파일을 만듭니다.', '저장할 위치를 선택하면 수정된 LRC를 만들고 현재 곡에 연결합니다.')
 .replace('데모 다시 열기','데모 보관함')
 .replace('<div class="keys">','<div class="keys"><span>미니 플레이어</span><kbd>Ctrl + M</kbd><span>바탕화면 가사</span><kbd>Ctrl + Shift + L</kbd><span>화면 돌아가기</span><kbd>Esc</kbd><span>가사 화면 조작부 숨기기</span><kbd>I</kbd><span>가사 전체 화면</span><kbd>F11</kbd><span>보관함 검색</span><kbd>Ctrl + F</kbd><span>LRC 저장</span><kbd>Ctrl + S</kbd>');
let player=read('player.js')
 .replace('cur.scrollTop=0;','cur.scrollTop=0;htmlVerse(i,inGap);')
 .replace('if(force||Math.floor(percent*canvas.width)', 'paintDock(ms,percent,force);\n if(force||Math.floor(percent*canvas.width)')
 .replace("if(!duration){$('musicInput').click();return}","if(!duration){send('files');return}")
 .replace("if(e.key==='Escape'&&document.body.classList.contains('big'))", "if(e.defaultPrevented)return;\n if(e.key==='Escape'&&document.body.classList.contains('big'))")
 .replace("if(e.key===' '&&e.target.matches('input[type=checkbox]'))return;","if(e.key===' '&&e.target.matches('input[type=checkbox]'))return;\n if(e.key===' '&&e.target.closest('button')&&e.target.matches(':focus-visible')&&e.target.id!=='mainPlay'&&e.target.id!=='play')return;");
let files=read('files.js');
files='let embedded=false;\n'+files.slice(files.indexOf('function detach'),files.indexOf('function leaveExample'))+
 files.slice(files.indexOf('function openEditor'),files.indexOf(' const blob=new Blob([exportLyrics'));
files=files.replace(' if(isDemo&&data.raw!==doc.raw)leaveExample();','').replace('peaks=samplePeaks(recording.getChannelData(0));sizeWave();','peaks=samplePeaks(recording.getChannelData(0));sizeWave();drawFocus();')
 .replace("setTrack();drawList();","setTrack();drawList();")
 +read('save.js');
let icons=read('icons.js').replace('const shapes={','const shapes={\n'+read('icons.add')+'\n');
let demo=read('demo.js').replace("'조용히 눈을 감으면','바람에 실린 네 목소리'","'저 멀리 해가 기울면','바람이 잠시 머물고'")
 .replace("'별이 머무는 이 밤에','우리의 노래가 흐르고','멀리 흩어진 작은 빛들이'","'<00:17.00>우리의 <00:17.55>여름이 <00:19.00>저물어','붉게 물든 바다 위로','너의 이름을 적어 봐'")
 .replace('별이 머무는 밤','여름의 끝').replace('[ar:SyncNote]','[ar:서하]').replace('function compose(){','function compose(variant=0){')
 .replace('const id=key+100*kind;','key+=[0,3,5,-2,-5,2][variant]; const id=key+100*kind;')
 .replace('c=chords[b%8]','c=chords[(b+variant*2)%8]').replace('tune[(b/2)%8]','tune[(b/2+variant)%8]').replace('t+i*.25,c[n]+12','t+i*.25,c[n]+(variant%2?0:12)');
const css=read('../ui.css').replace('data:image/png;base64,LAKE_IMAGE','/lake.png')+'\n'+read('music.css').replace('data:image/png;base64,SEA_HERE','/sea.png').replace('data:image/png;base64,ATLAS_HERE','/albums.png').replaceAll('#wide~#dock',':where(#wide)~#dock')+'\n'+read('fix.css')+'\n'+read('listening.css')+'\n'+read('studio.css')+'\n'+read('maker.css')+'\n'+read('words.css')+'\n'+read('polish.css')+'\n'+read('extras.css')+'\n'+read('links.css')+'\n'+read('desk28.css')+read('lab30.css')+read('suite31.css')+read('hub32.css')+read('sync33.css')+read('play34.css')+read('vault35.css')+read('system40.css');
const js=["window.addEventListener('error',e=>{if(!document.documentElement.dataset.ready40)window.chrome.webview.postMessage('failed '+e.message+' '+e.lineno)});",read('../lyrics.js'),demo,read('../mp3.js'),icons,player,files,read('music.js'),read('actions.js'),read('listening.js'),read('transport.js'),read('studio.js'),read('maker.js'),read('words.js'),read('gapless.js'),read('insights.js'),read('audioTools.js'),read('search27.js'),read('devices.js'),read('desk28.js'),read('manage28.js'),read('formats30.js'),read('analysis30.js'),read('lab30.js'),read('report30.js'),read('sound31.js'),read('suite31.js'),read('library32.js'),read('hub32.js'),read('sync33.js'),read('archive33.js'),read('collection34.js'),read('play34.js'),read('routing34.js'),read('vault35.js'),read('audio35.js'),read('backup35.js'),read('locale40.js'),read('playback40.js'),read('lyrics40.js'),read('packages40.js'),read('system40.js'),read('test40.js'),read('test35.js'),read('test34.js'),read('test33.js'),read('test32.js'),read('test31.js'),read('test30.js'),read('test28.js'),read('test27.js'),read('test26.js'),read('test.js'),"all('.logo').forEach(el=>el.innerHTML='<svg viewBox=\"0 0 38 38\"><path d=\"M3 16v7M11 10v18M19 4v30M27 11v15M35 16v5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"4.8\" stroke-linecap=\"round\"/></svg>');startLibrary();"].join('\n');
new Function(js);fs.writeFileSync('player.html',html.replace('STYLE_HERE',()=>css).replace('SCRIPT_HERE',()=>js));
