// Desktop regression harness for the Android HTML/CSS layer. No Android framework functions are called here.
(()=>{
const log=s=>chrome.webview.postMessage(s);
window.addEventListener('error',e=>log('FAIL '+e.message+' '+e.lineno));
window.addEventListener('unhandledrejection',e=>log('FAIL '+e.reason));
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),snap=name=>new Promise(r=>{window.nextScreen=r;log('snap '+name)});
const ok=(v,name)=>{if(!v)throw Error(name);log('PASS '+name)};
const tracks=['여름의 끝','잔향','파동','숲의 기억','새벽 두 시','일요일'].map((title,i)=>({id:'d'+i,title,artist:['서하','윤슬','도윤','온유림','한결','하루'][i],album:title,duration:82000,demo:i,lyrics:true}));
const data={id:'d0',at:18450,duration:82000,playing:false,ready:true,queue:tracks.map(t=>t.id),repeat:0,speed:1,a:-1,b:-1,timer:0};
const text=['<00:01.00>하루가 <00:02.00>저무는 <00:03.00>창가에','붉은 노을이 내려앉아','저 멀리 해가 기울면','바람이 잠시 머물고','<00:17.00>우리의 <00:18.00>여름이 <00:19.00>저물어','붉게 물든 바다 위로','너의 이름을 적어 봐','하나둘 길을 비추네'];
const source=Array.from({length:20},(_,i)=>'['+String(Math.floor((i*4+1)/60)).padStart(2,'0')+':'+String((i*4+1)%60).padStart(2,'0')+'.00'+']'+text[i%8]).join('\n');
let saved='',m3u='',soundSent=null,recorded=null,timerSent=null;
window.Android={post:raw=>{
 const v=JSON.parse(raw);
 if(v.op==='continuation'){window.lastContinuation=v;return}
 if(['train','sleepAfter','unplug','endPractice'].includes(v.op)){window.lastPractice=v;return}
 if(['facts','albumDates','listCamera'].includes(v.op)){window.lastLibraryRequest=v;return}
 if(v.op==='genres'){window.genreRequest=v;return}
 if(v.op==='haptic'){window.lastTouch=v;window.feedbackCount=(window.feedbackCount||0)+1;return}
 if(v.op==='trims'){window.testTrims=v.values;return}
 if(['bulkInfo','bulkCover','exportCatalog','duplicates'].includes(v.op)){window.lastOrganizer=v;return}
 if(['versionSave','versionDelete','compareLyrics'].includes(v.op)){window.lastStudio=v;return}
 if(v.op==='remember'){recorded=v;return}
 if(v.op==='timer'){timerSent=v;return}
 if(v.op==='shareText'){window.share33=v.text;return}
 if(['wave','cancelWave','immersive','history','recall'].includes(v.op))return;
 if(v.op==='writeList'){m3u=v.text;return}
 if(v.op==='sound'){soundSent=v;return}
 if(v.op==='dayLog'||v.op==='listArt'||v.op==='replayLog')return;
 if(v.op==='statistics'){window.receive('statistics',{'count.d0':3,'ms.d0':34000,'last.d0':1200,'count.d1':1,'last.d1':1300});return}
 if(v.op==='ready'){setTimeout(test,80);return}
 if(v.op==='stamp'){window.receive('stamp',{token:v.token,id:v.id,at:data.at});return}
 if(v.op==='updates'){window.lastUpdate=v;return}
 if(['screen','backup'].includes(v.op))return;
 if(v.op==='read'){window.receive('lyrics',{id:v.id,text:source});return}
 if(v.op==='save'){saved=v.text;return}
 if(v.op==='play'||v.op==='open')data.playing=true;
 if(v.op==='open'||v.op==='select')data.id=v.id;
 if(v.op==='pause')data.playing=false;
 if(v.op==='seek')data.at=v.value;
 if(v.op==='repeat')data.repeat=v.value;
 if(v.op==='speed')data.speed=v.value;
 if(v.op==='loop'){data.a=v.a;data.b=v.b}
 if(v.queue){data.queue=[...v.queue];data.shuffled=!!v.shuffled;data.linear=v.linear||[]}
 window.receive('state',{...data});
}};
async function test(){
 try{
 const $=id=>document.getElementById(id),press=id=>$(id).click();
 {
  const lib=$('library'),shelf=$('shelf'),bounds=k=>$(k).getBoundingClientRect();
  const preview={id:tracks[0].id,duration:82000,queue:tracks.map(t=>t.id),at:18450,playing:false,ready:true,shuffled:false,speed:1,repeat:0,a:-1,b:-1,timer:0,route:''};
  Object.assign(data,preview);
  closeSheet();showDemos=true;Object.assign(prefs,{appearance:'light',dark:false,moreContrast:false,editorLayout:false,split:false,theme:'coral',transitions:'off',hiddenTabs:[],returnHere:true});
  wideLibrary=false;applyPrefs();chooseView('library');goTab(5);window.receive('catalog',{tracks,state:{...data}});$('toast').hidden=true;
 const show=(label,...details)=>log('CASE '+label+' '+JSON.stringify(details));
 const touch=(el,kind,x,y)=>el.dispatchEvent(new PointerEvent('pointer'+kind,{pointerId:17,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:y}));
 const result=()=>[tab,inside?.hub||inside?.detail||inside?.curated||inside?.discovery||'-',musicDestination(),$('query').value,shelf.scrollTop];
 const menu=(text)=>[...$('content').querySelectorAll('button')].find(b=>b.textContent.includes(text)).click();
 const current=()=>[id,view,mode,active,hold,$('follow').hidden,$('lines').scrollTop,$('player').className];

 const pressText=s=>[...$('content').querySelectorAll('button')].find(b=>b.textContent===s).click();
 const $send=window.Android.post,cmds=[];window.Android.post=raw=>{const m=JSON.parse(raw);if(['loop','seek','queue','practice','stamp','train','backup','merge','select','open'].includes(m.op))cmds.push(m);$send(raw)};
 const setPlay=props=>{Object.assign(data,props);window.receive('state',{...data})};
 const over='1\n00:00:01,000 --> 00:00:07,000\nFirst\n\n2\n00:00:02,000 --> 00:00:03,000\nSecond\n\n3\n00:00:09,000 --> 00:00:12,000\nThird';
const samples=window.stabilityFixtures,box=$('content');chooseView('player');changeMode('lyric');prefs.layerView={mask:7,lead:0};prefs.readingIds=[];const shot=async name=>{$('toast').hidden=true;await snap(name)};const rows=(d=doc)=>d.rows.map(r=>[r.start,r.until??r.end,rowText(r)]);const exportFormat=(label)=>{saved='';formats();menu(label+' ·');return saved};const setup=(raw,at=1500,off=0)=>{closeSheet();loadLyrics(raw,off);setPlay({at,playing:false});paint(true);$('toast').hidden=true};

const type=(s,sel='textarea')=>{const f=box.querySelector(sel);f.value=s;f.oninput?.()};
const info=(name)=>show(name,sheetType,doc.raw,rows(),diagnose(doc,delta,lengthMs).messages,$('toast').hidden?'':$('toast').textContent);
const fresh=(...x)=>{closeSheet();clearDrafts(id);setup(...x)};
const rawApply=(s)=>{rawEditor();type(s);pressText('적용')};
const lineApply=(i,s)=>{editLine(i);type(s);pressText('이 줄에 적용')};
const checkUi=()=>{closeSheet();openEditor();menu('검사 ')};

const record=(issue,pass,actual)=>log('RESULT '+JSON.stringify({issue,pass:!!pass,actual}));
const attempt=(key,task)=>{try{task()}catch(e){log('ERROR '+key+' '+e.stack)}};

// INSERT_TESTS
}log('done');}catch(e){log('FAIL '+e.stack)}}localStorage.clear();})();
