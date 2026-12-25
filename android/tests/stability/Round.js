const grid=[];
const recovered=window.recoveredState;
if(!validBackup(recovered))throw Error("Invalid snapshot");
const priorSnapshot=values();replaceValues(recovered);
const recoveredDraft=readDraft('draft.d0');
record('12-archive',recoveredDraft==='[00:01]latest text\n[00:06]Beta',recoveredDraft);
replaceValues(priorSnapshot);
const fixture=[
 ['timed','[00:01]<00:01>One <00:03>two<00:05>\n[00:09]Next<00:12>'],
 ['layers','[00:01]Hello<00:04>||헬로||안녕\n[00:06]Bye<00:08>||바이||작별'],
 ['voice',samples['duet.lrc'].replace('Last','Last<00:10>')],
 ['literal',samples['bracket.lrc'].replace('[Intro]','[Intro]<00:04>').replace('[Chorus]','[Chorus]<00:08>')],
 ['srt',samples['nobr.srt']],['vtt',samples['nobr.vtt']],
 ['overlap',samples['over.srt']],['empty',samples['empty.lrc'].replace('Next','Next<00:09>')],
 ['ttml',samples['pause-end.ttml']],['whitespace',samples['gap.ttml']]
];
for(const [name,source] of fixture)for(const ext of ['LRC','TTML','SRT','WebVTT']){
 attempt('grid-'+name+'-'+ext,()=>{
  fresh(source);const input=doc;
  const output=exportFormat(ext);
  const summarize=d=>d.rows.filter(r=>!!rowText(r)).map(r=>[r.start,r.until??r.end,rowText(r)]);
  const from=summarize(input),to=summarize(parseLyrics(output)),ok=JSON.stringify(from)===JSON.stringify(to);
  grid.push([name,ext,ok]);if(!ok)log('DIFF '+JSON.stringify({name,ext,from,to}));
 });
}
log('GRID '+JSON.stringify(grid));
const state0={prefs:{...prefs},likes:['d0'],'edit.d0':{raw:'[00:03]Test',delta:10},'draft.d0':'pending','practice.d0':{speed:1},'review.d0':[{at:1000,note:'test'}]};
const next0={prefs:{...prefs,fontsize:28},likes:['d2'],'edit.d0':{raw:'[00:04]New',delta:0},'draft.d0':'incoming','practice.d0':{speed:1.5},'review.d0':[{at:2000,note:'new'}]};
let bad=0,checks=0;
for(let i=0;i<16;i++){
 const parts={settings:!!(i&1),practice:!!(i&2),edits:!!(i&4),lists:!!(i&8)};
 const v=restoreValues(state0,next0,parts);
 for(const [key,name] of [['prefs','settings'],['likes','lists'],['edit.d0','edits'],['draft.d0','edits'],['practice.d0','practice'],['review.d0','edits']]){
  checks++;if(JSON.stringify(v[key])!==JSON.stringify((parts[name]?next0:state0)[key]))bad++;
 }
}
record('control-restore',!bad,{checks,bad});

