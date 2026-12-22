let route34=null,auto34=null,devices34=[],routing34=false;
const rules34=getPref('rules34',[]);
const routeKey34=()=>route34?.key||outputKey33||'default';
function matchRule34(t,key){
 const genres=(t?.genre||'').toLowerCase().split(';').map(s=>s.trim());
 let best=null,score=-1;
 for(const rule of rules34){
  if(rule.key&&rule.key!==key||rule.genre&&!genres.includes(rule.genre))continue;
  const rank=(rule.key?2:0)+(rule.genre?1:0);
  if(rank>score){score=rank;best=rule}
 }
 return best;
}
function applyAuto34(){
 const rule=matchRule34(nowTrack,routeKey34());
 if(auto34===rule)return;auto34=rule;syncEQ(false);
}
function drawRules34(){
 const box=$('rules34');box.replaceChildren();
 for(const rule of rules34)actionRow34(box,rule.name+(rule===auto34?' · 사용 중':''),rule.device+' · '+(rule.genre||'모든 장르'),null,()=>{
  rules34.splice(rules34.indexOf(rule),1);storePref('rules34',rules34);applyAuto34();drawRules34();
 });
 show('routeInfo34','현재 '+(route34?.name||'Windows 기본 장치')+' · 기본 플레이어에만 적용됩니다. 개별 장치로 전환하면 16비트 스테레오로 출력되며 지연이 생길 수 있습니다.');
 $('deviceLag34').hidden=!route34;
 if(route34)$('ms34').value=route34.delay;
}
function presetOptions34(){
 return [...Object.entries(toneProfiles).map(([name,bands])=>({name,bands})),...profiles26.map(p=>({name:'내 EQ · '+p.name,bands:p.bands}))];
}
async function drawRoutes34(){
 $('preset34').replaceChildren(...presetOptions34().map((p,i)=>new Option(p.name,i)));
 $('genres34').replaceChildren(...[...new Set(songs.flatMap(t=>(t.genre||'').split(';').map(s=>s.trim())).filter(Boolean))].map(x=>new Option(x,x)));
 drawRules34();
 try{
  devices34=await native28('devices34');
  $('devices34').replaceChildren(new Option('Windows 기본 장치','-1'),...devices34.map(d=>new Option((d.id+1)+' · '+d.name,d.id)));
  $('devices34').value=route34?String(route34.id):'-1';
 }catch(e){say34(e.message)}
}
function disconnect34(){
 if(!route34)return;
 const {node,ctx}=route34;node.onaudioprocess=null;
 ctx.output34.disconnect(node);node.disconnect();ctx.output34.connect(ctx.destination);route34=null;applyAuto34();
}
async function routeTo34(id){
 if(routing34)return false;
 routing34=true;$('route34').disabled=true;
 try{
  if(id<0){await native28('route34',{number:-1});disconnect34();return true}
  const d=devices34.find(v=>v.id===id);
  if(!d)throw Error('장치를 다시 선택하세요.');
  if(!activeGraph){activeGraph=makeGraph(new AudioContext());previewBank=null;connectAudio(audio);if(tail)connectAudio(tail.el);syncEQ(false)}
  const ctx=activeGraph.ctx;await ctx.resume();
  const node=ctx.createScriptProcessor(2048,2,2);
  await native28('route34',{number:id,name:d.name,content:String(ctx.sampleRate)});
  disconnect34();
  const key='wave:'+id+':'+d.name;
  route34={...d,node,ctx,key,delay:clamp(+getPref('outputs33',{})[key]||0,-3000,3000)};
  node.onaudioprocess=e=>{
   if(node!==route34?.node||audio.paused&&!tail)return;
   const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1),pcm=new Int16Array(4096);
   for(let i=0;i<2048;i++){pcm[2*i]=clamp(l[i]*32767,-32768,32767);pcm[2*i+1]=clamp(r[i]*32767,-32768,32767)}
   send('pcm34:'+encode30(pcm));
  };
  ctx.output34.disconnect(ctx.destination);ctx.output34.connect(node);node.connect(ctx.destination);
  applyAuto34();return true;
 }catch(e){say34(e.message);return false}
 finally{routing34=false;$('route34').disabled=false;drawRules34()}
}
function initRoutes34(){
 on('refresh34',drawRoutes34);
 on('route34',async()=>{if(await routeTo34(+$('devices34').value))say34('출력 장치를 전환했습니다.')});
 on('saveLag34',()=>{
  const ms=$('ms34').valueAsNumber;
  if(!route34||!Number.isInteger(ms)||Math.abs(ms)>3000)return say34('−3000부터 3000까지 정수로 입력하세요.');
  route34.delay=ms;storePref('outputs33',{...getPref('outputs33',{}),[route34.key]:ms});render(true);say34('가사 지연값을 저장했습니다.');
 });
 on('rule34',()=>{
  const key=$('scope34').selectedIndex?'':routeKey34(),genre=$('genre34').value.trim().toLowerCase();
  const p=presetOptions34()[+$('preset34').value];if(!p)return;
  const rule={key,genre,device:key?(route34?.name||'기본 장치 '+key.slice(0,6)):'모든 장치',name:p.name,bands:p.bands.slice()};
  const i=rules34.findIndex(r=>r.key===key&&r.genre===genre);
  if(i>=0)rules34[i]=rule;else rules34.push(rule);
  storePref('rules34',rules34);applyAuto34();drawRules34();say34('규칙을 저장했습니다.');
 });
 bridge.addEventListener('message',e=>{if(e.data?.type==='lost34'){
  audio.pause();disconnect34();drawRules34();toast('출력이 끊겨 일시 정지하고 기본 장치로 돌아왔습니다.');
 }});
 setInterval(async()=>{
  if(!route34||routing34)return;
  try{
   const devices=await native28('devices34');
   if(route34&&!routing34&&!devices.some(d=>d.id===route34.id&&d.name===route34.name)){
    audio.pause();await routeTo34(-1);toast('장치가 분리되어 일시 정지하고 기본 장치로 돌아왔습니다.');
   }
  }catch{}
 },5000);
}
