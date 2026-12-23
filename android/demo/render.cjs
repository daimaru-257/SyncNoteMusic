const fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,p),"utf8");
const src=read('composer.js').replace('function compose(){','function compose(variant){')
.replace('const id=key+100*kind;','key+=[0,3,5,-2,-5,2][variant]; const id=key+100*kind;')
.replace('c=chords[b%8]','c=chords[(b+variant*2)%8]')
.replace('tune[(b/2)%8]','tune[(b/2+variant)%8]').replace('t+i*.25,c[n]+12','t+i*.25,c[n]+(variant%2?0:12)')
.replace("return {audio:new Blob([buf],{type:'audio/wav'}),peaks:samplePeaks(x)};","return buf;");
const render=Function(read('../app/src/main/assets/lyrics.js')+'\n'+src+'\nreturn compose;')();
const dir=path.join(__dirname,'../build/assets');fs.mkdirSync(dir,{recursive:true});
for(let i=0;i<6;i++)fs.writeFileSync(path.join(dir,'demo'+i+'.wav'),Buffer.from(render(i)));
