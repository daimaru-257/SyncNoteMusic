// A small, prefiltered cover texture keeps animation work independent of screen resolution.
function albumBackdrop(canvas){
 const ctx=canvas.getContext('2d',{alpha:false}),side=28,last=side-1;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const out=ctx.createImageData(canvas.width,canvas.height);
 const w=canvas.width,h=canvas.height;
 // Reuse the sprite decode when quickly cycling through bundled demo art.
 let sprite=null;
 let texture=null,key='',generation=0,from=null,fadeStart=0,phase=0;
 let animationsOff=false,visible=false,foreground=true,battery=false,ambient=false,mode='auto',playing=false;
 let scene='cover';
 let level=-1,plugged=false,threshold=20,slow=false,idleMotion=true,transitions='normal';
 const low=()=>!plugged&&threshold>0&&level>=0&&level<=threshold;
 const economy=()=>mode==='eco'||(mode==='auto'&&low());
 const canFade=()=>enabled()&&!economy()&&transitions!=='off'&&onScreen();
 // Choose ink and button surface together from the unshaded artwork.
 function controlPalette(pixels){
  let sum=0;
  for(let i=0;i<pixels.length;i+=3)sum+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
  const light=sum*3/pixels.length;
  document.getElementById('player').dataset.tone=light>155?'light':light<90?'dark':'mid';
 }
 function status(){
  const power=level<0?'':level+'%'+(plugged?' · 전원 연결':'');
  const label=battery||reduced.matches?'기기 설정으로 정지':mode==='off'?'끄기':
   economy()?(mode==='eco'?'절약':'배터리 부족으로 절약'):'기본';
  return {label,power,eco:economy(),paused:!idleMotion||economy()||!enabled()}
 }
 let timer=0,raf=0,previous=0,deferUntil=0,slowFrames=0,recoverAt=0;
 const clip=(v,max)=>Math.min(max,Math.max(0,v));
 function fallback(hue){
  const pixels=new Float32Array(side*side*3);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const a=hue*Math.PI/180+.95*(x-y)/side;
   for(let k=0;k<3;k++)pixels[3*(y*side+x)+k]=88+42*Math.cos(a-k*2.094)+36*y/side;
  }
  return pixels
 }
 function sampleCover(image,tile){
  const c=document.createElement('canvas');c.width=c.height=side;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingQuality='high';
  const cw=image.naturalWidth/(tile==null?1:3),ch=image.naturalHeight/(tile==null?1:2);
  const inset=tile==null?0:Math.min(cw,ch)*.018;
  g.fillStyle='#242532';g.fillRect(0,0,side,side);
  g.drawImage(image,tile==null?0:cw*(tile%3)+inset,tile==null?0:ch*Math.floor(tile/3)+inset,
   cw-2*inset,ch-2*inset,0,0,side,side);
  const src=g.getImageData(0,0,side,side).data;
  let pixels=new Float32Array(side*side*3),tmp=new Float32Array(pixels.length);
  for(let i=0;i<side*side;i++)for(let k=0;k<3;k++)pixels[i*3+k]=src[i*4+k];
  // Keep a pair of distinct cover accents before the blur washes out small details.
  const accents=coverAccents(pixels);
  // Repeated, separable box blur. Clamp to the current tile, including sprite edges.
  for(let pass=0;pass<4;pass++){
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const dst=3*(y*side+x);
    for(let k=0;k<3;k++){
     let sum=0;
     for(let j=-2;j<=2;j++)sum+=pixels[3*(pass%2?clip(y+j,last)*side+x:y*side+clip(x+j,last))+k];
     tmp[dst+k]=sum/5;
    }
   }
   const swap=tmp;tmp=pixels;pixels=swap;
  }
  pixels.accents=accents;return pixels
 }
 // Three weighted color clusters from the downsampled cover, kept in linear arrays.
 // Midtones and vivid pixels have more influence than bright borders or black bars.
 function palette(data){
  const seeds=[],weights=[];
  for(let i=0;i<data.length;i+=3){
   const r=data[i],g=data[i+1],b=data[i+2],l=(r+2*g+b)/4;
   weights.push(.12+(1-Math.abs(l-128)/130)*(.7+(Math.max(r,g,b)-Math.min(r,g,b))/85));
  }
  const dist=(i,c)=>(data[i]-c[0])**2+(data[i+1]-c[1])**2+(data[i+2]-c[2])**2;
  for(let n=0;n<3;n++){
   let best=0,max=-1;
   for(let i=0;i<data.length;i+=3){
    const d=weights[i/3]*(n?Math.min(...seeds.map(c=>dist(i,c))):1);
    if(d>max){max=d;best=i}
   }
   seeds.push(data.slice(best,best+3));
  }
  for(let pass=0;pass<5;pass++){
   const bins=seeds.map(()=>[0,0,0,0]);
   for(let i=0;i<data.length;i+=3){
    let nearest=0;
    for(let j=1;j<3;j++)if(dist(i,seeds[j])<dist(i,seeds[nearest]))nearest=j;
    const bin=bins[nearest],w=weights[i/3];
    bin[3]+=w;for(let k=0;k<3;k++)bin[k]+=data[i+k]*w;
   }
   bins.forEach((bin,j)=>{if(bin[3])for(let k=0;k<3;k++)seeds[j][k]=bin[k]/bin[3]});
  }
  return seeds;
 }
 function coverAccents(data){
  const colors=palette(data);
  const chroma=c=>Math.max(...c)-Math.min(...c);
  colors.sort((a,b)=>chroma(b)-chroma(a));
  const low=colors[0],high=colors[1];
  function tint(c,base){
   const l=.213*c[0]+.715*c[1]+.072*c[2],s=.46/(1+chroma(c)/160);
   return Array.from(c,v=>Math.max(24,Math.min(140,base+.12*(l-120)+(v-l)*s)))
  }
  return [tint(high,74),tint(low,88)]
 }
 let tones;
 const rgb=new Float32Array(3);
 function add(u,v,amount){
  const x=clip(u*last,last-.0001),y=clip(v*last,last-.0001);
  const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
  const a=(i+j*side)*3,b=a+3*side;
  for(let k=0;k<3;k++){
   const upper=texture[a+k]*(1-fx)+texture[a+k+3]*fx;
   const lower=texture[b+k]*(1-fx)+texture[b+k+3]*fx;
   rgb[k]+=amount*(upper*(1-fy)+lower*fy)
  }
 }
 function draw(now){
  if(!texture)return;
  const f=from?clip((now-fadeStart)/(transitions==='fast'?430:740),1):1,blend=f*f*(3-2*f);
  const dst=out.data,t=phase;
  const vivid=scene==='lyric',sat=vivid?1.57:scene==='queue' ? .86 : .97;
  const ax=.37*Math.sin(t*.91+1),ay=.37*Math.cos(t*.82+.5),bx=.36*Math.cos(1.27*t+2),by=.41*Math.sin(t+2);
  const s=Math.sin(t),c=Math.cos(t),s2=Math.sin(-1.43*t+.9),c2=Math.cos(-1.43*t+.9);
  for(let y=0;y<h;y++){
   const v=y/(h-1)-.5,drift=.095*Math.sin(6*v+t*1.6);
   for(let x=0;x<w;x++){
    const u=x/(w-1)-.5,dx=u+drift,dy=v+.085*Math.sin(5*u-1.7*t);
    // Rotate three overlapping views of the same image with slowly varying weights.
    const mix=.5+.48*Math.sin(4*dx-3*dy+t);
    rgb.fill(0);
    add(.5+.92*(dx*c-dy*s),.5+.96*(dy*c+dx*s),.52);
    add(.5+dx*c2-dy*s2+.23*s,.5+dy*c2+dx*s2+.19*c,.48*mix);
    add(.5-dy*.95+.22*c,.5+dx*.95-.24*s,.48*(1-mix));
    const wa=1/(.075+(dx-ax)**2+(dy-ay)**2);
    const wb=1/(.09+(dx-bx)**2+(dy-by)**2);
    const wc=1/(.07+(dx+ay)**2+(dy+bx)**2);
    for(let k=0;k<3;k++){
     const tone=(wa*tones[0][k]+wb*tones[1][k]+wc*tones[2][k])/(wa+wb+wc);
     rgb[k]=.61*rgb[k]+.39*tone;
    }
    const l=.213*rgb[0]+.715*rgb[1]+.072*rgb[2];
    // Soft highlights keep white controls readable even over a nearly white sleeve.
    const light=.5+.5*Math.sin(5*dx+2*dy+t*.8)*Math.cos(4*dy-t*.6);
    const gain=(.76+.21*light-.26*v*v)/(1+.0054*l);
    const shade=7+6*light;
    const p=(y*w+x)*4;
    for(let k=0;k<3;k++){
     const color=clip(shade+1.5*k+gain*(l+sat*(rgb[k]-l))*(vivid?1.06:scene==='queue' ? .74 : .91),204);
     let value=color;
     if(scene==='cover'&&texture.accents){
      const [top,base]=texture.accents;
      const f=clip(.55+v*1.17+.11*Math.sin(3*u+t)+.05*Math.cos(4*v-1.1*t),1);
      value=.29*color+.71*(top[k]+(base[k]-top[k])*f)
     }
     dst[p+k]=from?from[p+k]*(1-blend)+value*blend:value
    }
    dst[p+3]=255;
   }
  }
  if(f>=1)from=null;
  ctx.putImageData(out,0,0)
 }
 const onScreen=()=>visible&&foreground&&!document.hidden;
 const enabled=()=>mode!=='off'&&!battery&&!reduced.matches;
 // Move one existing texture on the compositor. Color sampling remains on
 // its own slower clock, separate from audio, lyric timing and drag transforms.
 let drift=null,hasLines=false;
 function syncDrift(){
  const eligible=hasLines&&scene==='lyric'&&texture&&onScreen()&&enabled()&&!economy()&&
   !animationsOff&&transitions!=='off'&&!!canvas.animate&&'scale' in canvas.style&&!lyricBudgetLimited();
  if(!eligible){drift?.cancel();drift=null;return}
  if(!playing){if(drift&&drift.playState!=='paused')drift.pause();return}
  if(!drift){
   // Keep the inset edge and the adjacent library pane fixed.
   drift=canvas.animate([
    {scale:'1 1'},
    {scale:'1.065 1.035'},
    {scale:'1.035 1.065'},
    {scale:'1 1'}
   ],{duration:36000,iterations:Infinity,easing:'linear'});
  }
  if(drift.playState==='paused')drift.play();
  const rate=slow?.35:1;
  if(drift.playbackRate!==rate)drift.playbackRate=rate;
 }
 function cancel(){
  clearTimeout(timer);cancelAnimationFrame(raf);timer=raf=previous=0;
  canvas.dataset.moving='false'
 }
 function tick(now){
  raf=0;
  if(!texture||!onScreen()){cancel();syncDrift();return}
  if(scene==='lyric'&&playing&&(!drift||lyricBudgetLimited()))syncDrift();
  // Do not regenerate the animated canvas while the lyric rows are moving.
  // Never postpone artwork changes or background refreshes indefinitely.
  if(scene==='lyric'&&previous&&!from&&enabled()&&now<deferUntil){
   timer=setTimeout(()=>{timer=0;raf=requestAnimationFrame(tick)},deferUntil-now);return
  }
  // Back off the full-screen redraw on consistently late frames. Deliberate
  // pauses for the lyric animation should not count as missed frames.
  if(scene==='lyric'&&previous&&enabled()&&!economy()&&now>=recoverAt){
   if(now-Math.max(previous,deferUntil)>175){
    if(++slowFrames>=2){recoverAt=now+3200;slowFrames=0;from=null}
   }else slowFrames=0;
  }
  // While presentation is late, keep the current artwork and give the
  // compositor the frame budget. Resume automatically without changing preferences.
  if(scene==='lyric'&&previous&&!from&&enabled()&&lyricBudgetLimited()){
   timer=setTimeout(()=>{timer=0;raf=requestAnimationFrame(tick)},850);return;
  }
  const moving=(playing||ambient&&idleMotion&&!economy())&&enabled();
  if(previous&&moving)phase+=Math.min(drift?360:260,now-previous)*(slow?.35:1)*(playing ? .000145 : .000062);
  previous=now;
  draw(now);
  canvas.dataset.moving=String(moving);
  if(moving||from)timer=setTimeout(()=>{timer=0;raf=requestAnimationFrame(tick)},scene==="lyric"&&now<recoverAt?740:economy()?320:from?30:playing?(drift?245:80):160);
  else previous=0
 }
 function refresh(){
  cancel();syncDrift();
  if(!canFade())from=null;
  canvas.dataset.policy=!enabled()?'off':economy()?'eco':'auto';
  document.body.classList.toggle('economy',economy()||battery);
  if(document.getElementById('motionStatus'))refreshMotionStatus();
  if(texture&&onScreen())tick(performance.now())
 }
 function artwork(track){
  const tile=Number.isInteger(track.demo)&&!track.custom?track.demo:null;
  const src=tile!=null?'albums.png':track.cover?'small/'+track.id+'?v='+track.cover:'';
  const identity=tile!=null?'demo:'+tile:src||'none:'+track.id;
  if(identity===key)return;
  key=identity;
  const request=++generation;
  function apply(pixels,kind){
   if(request!==generation)return;
   from=texture&&canFade()?out.data.slice():null;
   fadeStart=performance.now();texture=pixels;tones=palette(pixels);controlPalette(pixels);
   const dim=t=>'rgb('+Array.from(t,v=>Math.round(19+Math.max(0,Math.min(255,v))*.32)).join(',')+')';
   document.documentElement.style.setProperty('--sample-a',dim(tones[0]));
   document.documentElement.style.setProperty('--sample-b',dim(tones[1]));
   canvas.dataset.source=kind;canvas.dataset.track=track.id;
   refresh()
  }
  const substitute=()=>apply(fallback(parseInt(track.id.slice(0,4),16)%360||220),'fallback');
  if(!src){substitute();return}
  if(tile!=null&&sprite){
   try{apply(sampleCover(sprite,tile),'art');return}catch{sprite=null}
  }
  const image=new Image();
  image.onload=()=>{
   if(request!==generation)return;
   if(tile!=null)sprite=image;
   try{apply(sampleCover(image,tile),'art')}catch{ substitute() }
  };
  image.onerror=substitute;
  image.src=src;
 }
 document.addEventListener('visibilitychange',refresh);
 function changeMotion(){refresh();syncMotion();layoutPlayer()}
 if(reduced.addEventListener)reduced.addEventListener('change',changeMotion);else reduced.addListener(changeMotion);
 return {
  artwork,
  lyrics(present){
   if(hasLines===present)return;
   hasLines=present;syncDrift()
  },
  deferLyricFrame(ms){
   if(scene!=='lyric'||!enabled()||!previous)return;
   deferUntil=Math.min(performance.now()+ms,previous+430)
  },
  scene(value){
   deferUntil=0;
   if(value===scene)return;
   slowFrames=recoverAt=0;scene=value;canvas.dataset.scene=value;
   from=texture&&canFade()?out.data.slice():null;
   fadeStart=performance.now();refresh();
  },
  display(show,preference,idle=false){
   const next=preference||'auto';canvas.hidden=!show;
   if(visible===show&&mode===next&&idle===ambient)return;
   ambient=idle;
   visible=show;mode=next;refresh()
  },
  playback(value){if(playing!==value){playing=value;refresh()}},
  configure(settings){
   threshold=settings.autoEco??20;slow=!!settings.slowBackground;
   idleMotion=settings.idleMotion!==false;
   transitions=settings.transitions||'normal';
   refresh()
  },
  environment(value){
   foreground=value.visible;battery=value.saver;
   // Legacy hosts only reported one bit. Preserve their reduced-motion behavior.
   animationsOff=value.animationsOff??value.saver;
   if(Number.isFinite(value.level)){level=value.level;plugged=!!value.plugged}
   refresh()
  },
  status,
  get eco(){return economy()},
  get limited(){return battery||reduced.matches},
  get reduceLyrics(){return animationsOff||reduced.matches||!foreground}
 }
}

