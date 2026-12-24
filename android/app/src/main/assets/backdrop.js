// A small, prefiltered cover texture keeps animation work independent of screen resolution.
function albumBackdrop(canvas){
 const ctx=canvas.getContext('2d',{alpha:false}),side=28,last=side-1;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const out=ctx.createImageData(canvas.width,canvas.height);
 const w=canvas.width,h=canvas.height;
 // Reuse the sprite decode when quickly cycling through bundled demo art.
 let sprite=null;
 let texture=null,key='',generation=0,from=null,fadeStart=0,phase=0;
 let visible=false,foreground=true,battery=false,mode='auto',playing=false;
 let scene='cover';
 let timer=0,raf=0,previous=0;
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
  return pixels
 }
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
  const f=from?clip((now-fadeStart)/850,1):1,blend=f*f*(3-2*f);
  const dst=out.data,t=phase;
  const vivid=scene==='lyric',sat=vivid?1.57:scene==='queue' ? .86 : .97;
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
    const l=.213*rgb[0]+.715*rgb[1]+.072*rgb[2];
    // Soft highlights keep white controls readable even over a nearly white sleeve.
    const light=.5+.5*Math.sin(5*dx+2*dy+t*.8)*Math.cos(4*dy-t*.6);
    const gain=(.76+.21*light-.26*v*v)/(1+.0054*l);
    const shade=7+6*light;
    const p=(y*w+x)*4;
    for(let k=0;k<3;k++){
     const color=clip(shade+1.5*k+gain*(l+sat*(rgb[k]-l))*(vivid?1.06:scene==='queue' ? .74 : .91),204);
     dst[p+k]=from?from[p+k]*(1-blend)+color*blend:color
    }
    dst[p+3]=255;
   }
  }
  if(f>=1)from=null;
  ctx.putImageData(out,0,0)
 }
 const onScreen=()=>visible&&foreground&&!document.hidden;
 const enabled=()=>mode!=='off'&&!battery&&!reduced.matches;
 function cancel(){
  clearTimeout(timer);cancelAnimationFrame(raf);timer=raf=previous=0;
  canvas.dataset.moving='false'
 }
 function tick(now){
  raf=0;
  if(!texture||!onScreen()){cancel();return}
  const moving=playing&&enabled();
  if(previous&&moving)phase+=Math.min(250,now-previous)*.000145;
  previous=now;
  draw(now);
  canvas.dataset.moving=String(moving);
  if(moving||from)timer=setTimeout(()=>{timer=0;raf=requestAnimationFrame(tick)},mode==='eco'?150:55);
  else previous=0
 }
 function refresh(){
  cancel();
  if(!enabled()||!onScreen())from=null;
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
   from=texture&&enabled()&&onScreen()?out.data.slice():null;
   fadeStart=performance.now();texture=pixels;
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
 if(reduced.addEventListener)reduced.addEventListener('change',refresh);else reduced.addListener(refresh);
 return {
  artwork,
  scene(value){
   if(value===scene)return;
   scene=value;canvas.dataset.scene=value;
   from=texture&&enabled()&&onScreen()?out.data.slice():null;
   fadeStart=performance.now();refresh();
  },
  display(show,preference){
   const next=preference||'auto';canvas.hidden=!show;
   if(visible===show&&mode===next)return;
   visible=show;mode=next;refresh()
  },
  playback(value){if(playing!==value){playing=value;refresh()}},
  environment(value){foreground=value.visible;battery=value.saver;refresh()},
  get limited(){return battery||reduced.matches}
 }
}
