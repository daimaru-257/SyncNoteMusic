'use strict';
// Match the 158 open cases against completed Android runs. An assertion is never inferred from a version number.
const fs=require('fs'),path=require('path');
const base=process.argv[2]||'evidence/candidate',root=process.argv[3]||'evidence/devices';
const read=f=>fs.readFileSync(f,'utf8').trim();
const all=JSON.parse(read(path.join(base,'coverage.json'))),pending=all.filter(x=>!x.checks.length);
if(pending.length!==158||all.length!==305||new Set(all.map(x=>x.id)).size!==305)throw Error('inventory');
const suites='426 427 428 restart recent 4310 432 433 434 439 extra uiextra early landscape deep external loops codec'.split(' ');
const devices=process.argv.includes('--tablet')?['Y704']:['Y704','Phone'],rows=[];
const minimum={426:199,427:29,428:29,4310:33,432:17,433:22,434:16,439:133,deep:6,early:27,external:18,extra:14,loops:27,codec:2,landscape:1,recent:55,restart:24,uiextra:34};
for(const device of devices){
 const folder=path.join(root,device);
 if(read(folder+'/before.txt')!==read(folder+'/after.txt'))throw Error('Changed build');
 for(const suite of suites){
  const lines=read(folder+'/'+suite+'.log').split(/\r?\n/);
  if(lines.filter(l=>/^(?:(?:NATIVE|\d+) )?(?:PASS|BROKEN) /.test(l)).length<minimum[suite])throw Error('Truncated '+device+' '+suite);
  if(!/^(?:\d+ )?DONE(?: @\d+)?$/.test(lines.at(-1))||lines.some(x=>/^(?:\d+ )?(?:FAIL\b|FATAL EXCEPTION|Uncaught )/.test(x)))throw Error(device+' unfinished '+suite);
  lines.forEach((line,i)=>{
   const m=line.match(/^(?:(?:NATIVE|\d+) )?(PASS|BROKEN) (.*?)(?: @\d+)?$/);
   if(m)rows.push({device,suite,line:i+1,pass:m[1]==='PASS',text:m[2]})
  })
 }
}
const link=(id,suite,prefix)=>{
 const item=pending.find(x=>x.id===id);
 if(!item)throw Error('unexpected '+id);
 for(const token of prefix.split('+')){
  const hits=rows.filter(r=>r.suite===suite&&r.text.startsWith(token));
  if(!devices.every(d=>hits.some(r=>r.device===d)))throw Error(id+' missing '+suite+'/'+token);
  item.checks.push(...hits)
 }
};
const group=(ver,suite,pattern)=>pattern.split('|').forEach((p,i)=>{if(p)link(ver+'-'+String(i+1).padStart(2,'0'),suite,p)});
for(const id of pending.map(x=>x.id)){
 for(const s of ['extra','uiextra','deep','landscape','external'])if(rows.some(r=>r.suite===s&&r.text.startsWith(id+' ')))link(id,s,id+' ');
}
link('101-07','loops','loop 300ms x1 +loop 300ms x1.5 +loop 1000ms x1 +loop 1000ms x1.5 +loop 301ms x2 +loop 750ms x0.5 ');
link('101-07','codec','AAC stereo 48k 300ms +AAC stereo 48k 1000ms ');
group(101,'early','|mixed timestamp and text input||SRT format and end retained+reject invalid subtitle start||||word after next line+word order and track length||expanded library survives like|playlist covers both libraries');
group(300,'early','|||unavailable file cannot|overlap counts already+estimate keeps counting||removing cover track+stale playlist artwork|rename from search||new import clears|malformed calendar dates+partial metadata dates');
link('360-04','early','restore chart after radio+restore picks after radio');
link('364-10','early','blank end cues+two taps restore shifted gap');
link('368-08','early','undo restores original slot');
group(420,'426','hold survives two delayed updates|player return offsets|library grid after search|excluded album returns home|removed favorite disappears|restore album origin+restore home parent|offline row and time+reconnect opens');
group(421,'426','eight local records survive rejected deletion+successful acknowledgement cleans|search keeps linked registration|rank beyond visible cards included|hold through delayed chart response+hold through delayed mix response|chart keeps position|playlist does not overwrite library+artist browse preserves|restored query persists across second tab switch|current shortcut cover');
group(422,'426','unique recordings after bulk append|deleted parent skipped|album library unchanged after delete|chart list restored from ranking|temporary favorite accessible|recent album hold during catalog refresh+chart hold during catalog refresh|old song settings cleared+same key is visible');
group(423,'426','424 pin transfer on removal|424 deleted rule skipped|424 tag change in another tab|424 browse smart list keeps origin+424 search menu keeps origin|424 newly restored track enters live feed||424 alias favorite counted once|424 append keeps one recording+424 play all retains');
link('423-06','restart','cold launch all genre tracks+cold launch all ranked tracks+cold launch latest songs+cold launch radio replay');
group(424,'426','425 liked playback opens lyrics|425 day history includes previous registrations|425 pinned playlist returns home|425 renamed tag results retained||425 prior registration pinned|425 auto continuation uses current registration once|425 tag found without rewriting sibling||425 past track replaces current alias without duplicate');
link('424-05','restart','cold launch monthly ranking+cold launch month parent');
link('424-09','restart','cold launch album favorite filter+cold launch playlist settings');
group(425,'426','autoplay queue and linear unique|426 no other month borrowed|426 all three pins survive primary removal|426 chart reacts to service statistics revision+426 recent playlist reacts|426 home includes file once|426 new station playlist unique|426 replay opens album+426 replay opens artist|426 batch edits all visible registrations|426 disable both search buttons|426 absent excludes linked siblings');
group(426,'427','427 batch labels survive skip+427 batch metadata stays open|427 audit finds saved edit all+427 ZIP uses saved registration all|427 correct detail album+427 correct detail artist|427 both recordings excluded|427 queue selection survives skip|427 daily refresh on next song|427 recover all three pins+427 only removed registration cleaned');
group(427,'428','428 late song response+428 late art response|428 split during confirmation+428 merge requires fresh|428 late removal cannot+428 late removal with reorder|428 import counts recordings+428 ZIP single source+428 ZIP retains distinct versions|428 hidden favorite cannot|428 new list uses primary cover fallback+428 art selection keeps|428 CSV status+428 hidden CSV|428 repeat refreshes recent history+428 recent history stays open');
group(431,'432','1 duplicate blocked+1 stale ignored|2 emergency removed|3 archived source only+3 newer identical source|4 legacy accepted|5 isolated|6 hidden title|7 oversized blocked|8 cloned art');
group(432,'433','1 previous ZIP restored+1 rollback kept live+1 return to original|2 merged size refused|3 unrelated failure ignored|4 archive identity+4 resume archived|5 confirm retained on track change|6 reading flag cleanup|7 visible version added once|8 invalid line and offset isolated');
group(433,'434','1 over limit rolled back|2 partial restore retains source|3 removed song excluded|4 suggested song added|5 alternate bookmark|6 exactly two playlist paths|7 retry kept both ZIPs+7 deferred copy readable|8 persisted pin cleanup');
group(434,'439','1 partial restore retains source+1 ZIP retains source|2 emergency rebind after reload|3 partial import keeps both registrations|4 revised count+4 exported one path|5 stale search cleared|6 cancel resumes ordinary backup|7 real ZIP collision|8 choose edited file+8 keep existing version');
group(435,'439','0 then 2 SHA256 preserved+2 then 1 SHA256 preserved|auto raw and zero timing removed after reopen|2 emergency rebind after reload|choice invalidated on removal|path conflict Music/Live+resolved live /storage|two distinct portable paths');
group(436,'439','80 ms double press deduplicated|stale timing opens diff before replacing|compare preserves emergency source and timing|compare without edits leaves no raw|||cancel ZIP preserves recovery|hidden count on completion|separate files, restored tokens');
const limits={
 '190-01':'기기에서 설치 요건을 모의하고 설치 요청 직전까지 측정했습니다. 실제 업데이트 다운로드와 시스템 설치창 표시는 미확인입니다.',
 '220-01':'Android 시험용 파일 제공자의 URI를 음소거 재생했습니다. 별도 앱에서 ACTION_VIEW로 임시 읽기 권한을 넘겨 실제 재생을 확인했습니다.',
 '220-02':'재생 중 같은 URI를 다시 추가해 등록 키와 곡 수를 확인했습니다. 별도 파일 제공 앱이 영구 읽기 권한을 전달한 뒤에도 재생과 단일 등록이 유지됐습니다.',
 '101-07':'오디오 버퍼의 프레임 수와 실제 재생 헤드 진행을 확인했습니다. WAV는 원본 구간과 CRC를 대조했습니다. meanErrorMs는 여러 주기에서 측정한 평균 시간 차이입니다. 최대 지연이나 청감 측정값은 아닙니다.',
 '430-06':'저장 거절을 주입한 뒤 15,559자 초안을 재시도해 SQLite 트랜잭션 1회로 교체했습니다. 실제 저장장치를 가득 채우지는 않았습니다.',
 '430-07':'복구 기록을 만든 뒤 시험 파일을 변경하고 앱을 강제 종료해 다음 실행의 롤백을 확인했습니다.',
 '420-08':'Android WebView의 논리 해상도를 780×360으로 맞춰 검사했습니다. 기기 자동 회전은 검사하지 않았습니다.',
 '101-05':'보정한 시각이 입력 전후 재생 위치 범위에서 얼마나 벗어나는지 확인했습니다. 입력 장치 지연은 포함하지 않습니다.',
 '101-09':'화면에 곡 변경 상태를 전달해 대기열 강조 및 다음 곡을 확인했습니다. 물리 미디어 버튼은 사용하지 않았습니다.'
};
for(const item of pending){
 if(!item.checks.length)throw Error('unlinked '+item.id);
 if(item.id==='101-07'&&!devices.every(d=>item.checks.filter(r=>r.device===d).length===8))throw Error('missing timing runs');
 item.note=limits[item.id]||'';
 item.status=item.checks.some(r=>!r.pass)?'재현':['190-01'].includes(item.id)?'부분 확인':'통과';
}
const missing=rows.filter(r=>!r.pass&&!pending.some(x=>x.checks.includes(r)));
if(missing.length)throw Error('Unmapped failures '+JSON.stringify(missing));
const totals=Object.fromEntries(devices.map(d=>[d,{pass:rows.filter(x=>x.device===d&&x.pass).length,fail:rows.filter(x=>x.device===d&&!x.pass).length}]));
console.log(totals);console.log(['통과','재현','부분 확인'].map(s=>[s,pending.filter(x=>x.status===s).length]));
fs.writeFileSync(root+'/remaining.json',JSON.stringify({totals,pending},null,2));
if(pending.some(x=>x.status!=='통과'))process.exitCode=2;


