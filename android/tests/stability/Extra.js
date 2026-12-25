const raw='[00:01]Alpha\n[00:06]Beta',old='[00:01]earlier text\n[00:06]Beta',latest='[00:01]latest text\n[00:06]Beta';
fresh(raw);store('prefs',prefs);const k='draft.'+id;let checkpointValue='',backupCmd=null;
const sendOriginal=window.Android.post;
window.Android.post=raw=>{const m=JSON.parse(raw);if(m.op==='backup')backupCmd=m;sendOriginal(raw)};
window.Android.checkpoint=(key,value)=>{checkpointValue=value;return true};
rawEditor();type(old);makeBackup(true);
record('12-base',backupCmd.values[k]===old&&readDraft(k)===old,{live:readDraft(k),backup:backupCmd.values[k]});
const original=Storage.prototype.setItem;
try{
 Storage.prototype.setItem=function(key,value){if(key===k)throw new DOMException('mock quota','QuotaExceededError');return original.call(this,key,value)};
 type(latest);const warning=$('toast').textContent;backupCmd=null;makeBackup(true);
 log('SNAPSHOT '+JSON.stringify(backupCmd.values));
 record('12-quota',backupCmd.values[k]===latest,{live:readDraft(k),backup:backupCmd?.values[k],latestCheckpoint:JSON.parse(checkpointValue),warning});
}finally{Storage.prototype.setItem=original}
type(latest);makeBackup(true);record('12-retry',backupCmd.values[k]===latest,backupCmd.values[k]);
closeSheet();clearDrafts(id);
const prior=values();store('edit.'+id,{raw:old,delta:0});const disk=JSON.stringify(values()),u=undo.length;
try{
 Storage.prototype.setItem=function(key,value){if(key==='edit.'+id)throw new DOMException('mock quota','QuotaExceededError');return original.call(this,key,value)};
 const savedOk=setEdit(latest,0);record('control-write',!savedOk&&JSON.stringify(values())===disk&&undo.length===u&&doc.raw===raw,{savedOk,undoChange:undo.length-u,active:doc.raw});
}finally{Storage.prototype.setItem=original}
let mix=[];for(const fade of [-1,0,2,4,6,8,10])for(const left of [0,299,300,5000,19999,20000,25799,120000,300000])for(const right of [300,19999,20000,40000,200000])for(const same of [false,true])mix.push(mixSpan(fade,left,right,same));
log('MIX '+JSON.stringify(mix));
let comparisons=0,errors=0;for(let n=1;n<=8;n++){
 const keys=Array.from({length:n},(_,i)=>'K'+i);
 for(const cur of keys)for(let mask=0;mask<(1<<n);mask++)for(const how of ['next','end','up','down','remove']){
  const selected=new Set(keys.filter((k,i)=>mask>>i&1)),moving=k=>k!==cur&&selected.has(k);
  const changed=moveGroup(keys,selected,cur,how),actual=changed.filter(moving),other=changed.filter(k=>!moving(k)),original=keys.filter(moving);
  let ok=other.join()===keys.filter(k=>!moving(k)).join()&&actual.join()===(how==='remove'?'':original.join())&&changed.includes(cur)&&changed.length===new Set(changed).size;
  if(how==='next')ok&&=changed.slice(changed.indexOf(cur)+1,changed.indexOf(cur)+1+original.length).join()===original.join();
  if(how==='end')ok&&=changed.slice(changed.length-original.length).join()===original.join();
  if(how==='up'||how==='down')ok&&=original.every(k=>[0,how==='up'?-1:1].includes(changed.indexOf(k)-keys.indexOf(k)));
  comparisons++;if(!ok)errors++;
 }
}
record('control-order',errors===0,{comparisons,errors});
for(const n of [100,1900,2100,2300,2500]){
 const start=100,step=170;
 const lrc=Array.from({length:n},(_,i)=>{
  const a=start+i*step*20;
  return '['+clock(a,true)+']'+Array.from({length:19},(_,j)=>'<'+clock(a+j*step,true)+'>가').join('')+'<'+clock(a+step*19,true)+'>';
 }).join('\n');
 const length=start+n*step*20,from=parseLyrics(lrc),out=exportTTML(from,0,length),sourceBytes=new Blob([lrc]).size,bytes=new Blob([out]).size;
 const opLength=JSON.stringify({op:'save',id,text:out,format:'ttml'}).length;
 if(n===2300||n===2500){
  const prior={doc,delta,lengthMs};
  try{
   doc=from;delta=0;lengthMs=length;$('toast').hidden=true;
   const output=exportFormat('TTML'),message=$('toast').hidden?'':$('toast').textContent;
   record('13-menu-'+n,n===2300?output===out:!output&&message.includes('2 MiB'),{sent:!!output,message});
  }finally{closeSheet();doc=prior.doc;delta=prior.delta;lengthMs=prior.lengthMs}
 }
 let stopped=false;
 try{checkLyricSize(out)}catch(e){if(!e.message.includes('2 MiB'))throw e;stopped=true}
 record('13-size-'+n,stopped===(bytes>2097152),{n,sourceBytes,bytes,stopped,chars:out.length,opLength,rows:from.rows.length,errors:diagnose(from,0,length).messages.length});
}

for(const diff of [-1,0,1]){
 const cap=2097152+diff,body='가'.repeat(Math.floor(cap/3))+'A'.repeat(cap%3);
 let stopped=false;
 try{checkLyricSize(body)}catch(e){if(!e.message.includes('2 MiB'))throw e;stopped=true}
 record('13-byte-'+cap,stopped===(diff===1),{cap,stopped});
}
