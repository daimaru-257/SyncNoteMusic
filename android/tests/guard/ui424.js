window.addEventListener('DOMContentLoaded',async()=>{
 const result=document.createElement('pre');result.id='result';result.hidden=true;document.body.prepend(result);
 const log=m=>result.textContent+=' '+m,check=(ok,m)=>log(ok?m:'FAIL-'+m);
 const clickKey=k=>document.querySelector('[data-setting="'+k+'"]').click();
 const frame=()=>new Promise(r=>setTimeout(r,100));
 try{
 const items=Array.from({length:6},(_,demo)=>({id:'d'+demo,demo,title:'테스트 '+demo,artist:'SyncNote',album:'산책',duration:180000,revision:1}));
 window.receive('catalog',{tracks:items,dates:[1,0,0,0,0],state:{id:'d0',at:0,duration:180000,playing:false,repeat:0,shuffled:false,speed:1,queue:['d0','d1','d2'],a:-1,b:-1,timer:0}});
 settings();clickKey('presentation');check($('sheetTitle').textContent==='재생 화면과 탐색','launch');
 if(location.hash==='#home')return;
 clickKey('displayFlow');check(!displayEnabled('Flow'),'off');clickKey('displayFlow');check(displayEnabled('Flow'),'on');
 closeSheet();switchLibrary(true);check(showDemos&&$('shade').hidden,'demo');
 if(location.hash==='#album'){
  song.album='테스트용 아주 긴 앨범 제목 하나 둘 셋 넷 다섯 여섯 일곱 여덟 아홉 열 2026 Remaster';openDetail(song,'album');await frame();
  const hero=document.querySelector('.albumHero'),buttons=hero.querySelector('.recordActions');
  log('room='+$('shelf').style.getPropertyValue('--album-room')+' end='+buttons.getBoundingClientRect().bottom+' mini='+$('mini').getBoundingClientRect().top);
  check(buttons.getBoundingClientRect().bottom<=$('mini').getBoundingClientRect().top,'album');return
 }
 settings();clickKey('lyrics');check(sheetType==='lyricsPrefs','preview');backFromSettings();check($('sheetTitle').textContent==='설정','back');closeSheet();
 chooseView('player');changeMode('lyric');
 loadLyrics(Array.from({length:20},(_,i)=>'[00:'+String(i*2).padStart(2,'0')+'.00]테스트 줄 '+i+' 가사 미리보기의 긴 문장과 줄바꿈 확인 || 발음 || 번역').join('\n'),0);
 lyricStyles[id]={size:32,align:'right'};applySongStyle();startSettings(lyricPage);clickKey('compare');
 await frame();const sample=document.querySelector('.sampleLine'),row=$('lines').querySelector('button[data-index]');
 log('caption='+document.querySelector('.sampleCaption').textContent);
 check(sample.dataset.align==='right'&&sample.style.getPropertyValue('--font')==='32px','song');
 const css=getComputedStyle(row),actual=parseFloat(css.width)-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight)-parseFloat(css.borderLeftWidth)-parseFloat(css.borderRightWidth);check(Math.abs(parseFloat(sample.style.width)-actual)<.05&&row.offsetWidth>0,'width');
 check($('sheet').scrollWidth<=$('sheet').clientWidth+1,'overflow');
 if(location.hash==='#preview')return;
 closeSheet();await frame();const next=$('lines').children[2];next.click();check(window.calls.some(m=>m.op==='seek'),'tap');
 check(cascade.length>0,'tapMove');log('motion='+cascade.length+' enabled='+lyricSlideEnabled()+' view='+view);
 if(cascade.length)check(cascade.every(e=>e.effect.getTiming().duration<=300),'tapTime');
 time=6000;paint();check(cascade.length>0,'autoMove');log('auto='+cascade.length);
 if(cascade.length)check(cascade.every(e=>e.effect.getTiming().duration<=355),'autoTime');
 stopCascade();loadLyrics(Array.from({length:32},(_,i)=>'[00:0'+(i*.12).toFixed(2)+']테스트 '+i).join('\n'),0);time=1200;paint(true);time=1320;paint();log('short='+cascade.length);check(doc.rows.length===32&&cascade.length>0&&cascade.every(e=>e.effect.getTiming().duration<=87),'quick');prefs.transitions='off';time=480;paint();check(!cascade.length,'reduce');prefs.transitions='normal';
 
 options();const actionCount=document.querySelectorAll('#content .action').length;check(document.querySelectorAll('.toolGroup').length===3,'groups');closeSheet();prefs.displayGroups=false;options();check(document.querySelectorAll('#content .action').length===actionCount,'allTools');prefs.displayGroups=true;closeSheet();
 commitOrder(['d0','d2','d1']);await Promise.resolve();document.querySelector('.orderUndo').click();
 check(queue.join()==='d0,d1,d2','undo');check($('shade').hidden,'stay');closeSheet();
 chooseView('library');await frame();const shelf=$('shelf');const tall=node('div');tall.style.cssText='height:3000px;min-height:3000px';shelf.append(tall);shelf.scrollTop=500;shelf.dispatchEvent(new Event('scroll'));
 const compact=document.body.classList.contains('compactTabs');
 log('mini='+$('mini').clientWidth+' y='+shelf.scrollTop+' compact='+compact);
 if(location.hash==='#dock')return;
 if(compact){check($('expandNavigation').offsetWidth>=44&&$('compactSearch').offsetWidth>=44,'hit');$('compactSearch').click();check(!$('searchbox').hidden&&!document.body.classList.contains('compactTabs'),'search')}
 const nav=$('musicNav'),itemsNav=[...nav.querySelectorAll('button[id^=dest-]')],chosen=itemsNav.find(b=>b.classList.contains('chosen')),other=itemsNav.find(b=>b!==chosen);
 const ptr=(b,i,type)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:i,button:0,isPrimary:i===1}));
 ptr(chosen,1,'pointerdown');ptr(other,2,'pointerdown');
 const dots=[...nav.querySelectorAll('.navPress')];check(dots.length===2&&dots[0].classList.contains('currentPress')&&!dots[1].classList.contains('currentPress'),'multi');
 check(getComputedStyle(dots[0]).backgroundColor!==getComputedStyle(dots[1]).backgroundColor,'colors');
 ptr(other,2,'pointercancel');ptr(chosen,1,'pointercancel');check(!nav.querySelector('.navPress'),'cancel');
 window.receive('insets',[0,0,true]);check(!nav.offsetHeight,'IME');window.receive('insets',[0,0,false]);check(nav.offsetHeight>0,'restore');
 log('DONE')
 }catch(e){log(e.stack)}
});






