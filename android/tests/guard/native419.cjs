const fs=require('fs'),dir='build/labstorage/app/src/main/',native=dir+'java/com/syncnote/music/MainActivity.java'
fs.writeFileSync(native,fs.readFileSync(native,'utf8').replace('final class Bridge{',`final class Bridge{
  @JavascriptInterface public boolean qaLyric(String raw){
    try{java.nio.file.Files.write(library.lyric("d0").toPath(),raw.getBytes("UTF-8"));return true;}catch(Exception e){return false;}
  }`))
fs.copyFileSync('app/src/main/assets/mobile.js',dir+'assets/mobile.js')
fs.appendFileSync(dir+'assets/mobile.js','\n'+fs.readFileSync('tests/guard/native419.js','utf8'))
