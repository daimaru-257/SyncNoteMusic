package com.syncnote.music;
import java.nio.charset.*;
public final class CatalogTest {
    static void check(boolean v,String label){if(!v)throw new AssertionError(label);System.out.println("PASS "+label);}
    public static void main(String[] args)throws Exception{
        check(LyricBatch.stem("Song.live.MP3","").equals("Song.live"),"retain dots in audio stem");
        check(LyricBatch.stem("","Demo").equals("Demo"),"missing filename uses title");
        java.util.Map<String,String> files=new java.util.HashMap<>();
        LyricBatch.unique(files,"Music","a");LyricBatch.unique(files,"MUSIC","b");LyricBatch.unique(files,"music","c");
        check(files.size()==1&&files.get("music")==null,"ambiguous file names stay blocked");
        LyricBatch.unique(files,"음악","a");LyricBatch.unique(files,java.text.Normalizer.normalize("음악",java.text.Normalizer.Form.NFD),"b");
        check(files.size()==2&&files.get("음악")==null,"normalize Korean filenames before matching");
        Rehearsal run=new Rehearsal(3,3,2,10,75);
        check(run.round==1&&run.delay==3000&&run.speed()==.75f,"lead-in before the first repetition");
        check(run.advance()&&run.delay==2000&&run.speed()==.85f,"rest and increment before next repetition");
        check(run.advance()&&!run.advance()&&run.round==3,"finite repetition stops on selected round");
        Rehearsal infinite=new Rehearsal(0,0,0,25,150);
        for(int n=0;n<120;n++)infinite.advance();
        check(infinite.round==121&&infinite.speed()==2,"unlimited repetition caps playback speed");
        check(Rehearsal.headset(4)&&Rehearsal.headset(8)&&Rehearsal.headset(26)&&!Rehearsal.headset(2),"wired and Bluetooth route classes exclude speaker");
        Pcm region=new Pcm(2);
        java.nio.ByteBuffer pcm=java.nio.ByteBuffer.allocate(16).order(java.nio.ByteOrder.LITTLE_ENDIAN);
        for(short x:new short[]{5000,-6000,900,100,-2000,300,15000,0})pcm.putShort(x);
        pcm.flip();region.accept(pcm,2,2,1000,0,1000,2000);
        check(region.peaks[0]==900&&region.peaks[1]==2000&&region.count==4,"stereo waveform excludes pre-roll and post-roll");
        Pcm energy=new Pcm(0);
        java.nio.ByteBuffer floats=java.nio.ByteBuffer.allocate(8).order(java.nio.ByteOrder.LITTLE_ENDIAN);
        floats.putFloat(-.5f).putFloat(.5f).flip();energy.accept(floats,4,1,1000,0,0,2000);
        check(energy.count==2&&energy.sum==.5,"float PCM energy");
        String lrc="[00:01.23]우리의 여름이 저물어";
        check(Catalog.nameKey("Track 01.Final.FLAC").equals(Catalog.nameKey("track 01.final.LRC")),"case insensitive sidecar name");
        check(!Catalog.nameKey("Track.mp3").equals(Catalog.nameKey("Track 1.lrc")),"distinct sidecar names");
        check(Catalog.decode(lrc.getBytes(StandardCharsets.UTF_8)).equals(lrc),"UTF-8 Korean lyric");
        check(Catalog.decode(lrc.getBytes(StandardCharsets.UTF_16)).equals(lrc),"UTF-16 lyric with BOM");
        check(Catalog.decode(lrc.getBytes(Charset.forName("EUC-KR"))).equals(lrc),"legacy Korean lyric");
        for(String[] test:new String[][]{{"Shift_JIS","[00:03]こんにちは世界"},{"GB18030","[00:03]简体中文测试"},{"UTF-8","[00:03]日本語||한국어"}})
            check(Catalog.decode(test[1].getBytes(test[0])).equals(test[1]),"text "+test[0]);
        check(LyricInput.key("01 - My Song").equals(LyricInput.key("My_Song.ko")),"candidate normalization");
        String timed="[00:01.10]테스트";
        byte[] frame=("\003eng\0"+timed).getBytes(StandardCharsets.UTF_8);
        java.io.ByteArrayOutputStream tag=new java.io.ByteArrayOutputStream();
        java.io.DataOutputStream out=new java.io.DataOutputStream(tag);
        out.writeBytes("ID3");out.write(new byte[]{3,0,0});out.writeInt(frame.length+10);
        out.writeBytes("USLT");out.writeInt(frame.length);out.writeShort(0);out.write(frame);
        check(LyricInput.read(new java.io.ByteArrayInputStream(tag.toByteArray())).equals(timed),"MP3 timed USLT");
        tag.reset();byte[] comment=("LYRICS="+timed).getBytes(StandardCharsets.UTF_8);
        out.writeBytes("fLaC");out.writeInt(0x84000000+12+comment.length);
        out.writeInt(0);out.writeInt(Integer.reverseBytes(1));out.writeInt(Integer.reverseBytes(comment.length));out.write(comment);
        check(LyricInput.read(new java.io.ByteArrayInputStream(tag.toByteArray())).equals(timed),"FLAC LYRICS field");
        check(ReleaseFeed.newer("1.10.0","1.9.9")&&ReleaseFeed.newer("2.0.0","1.99.99"),"numeric release ordering");
        check(!ReleaseFeed.newer("1.8.0","1.8.0")&&!ReleaseFeed.newer("1.7.3","1.8.0"),"equal and older versions skipped");
        check(!ReleaseFeed.TAG.matcher("v4.0.0").matches()&&!ReleaseFeed.TAG.matcher("android-v1.9.0-beta.1").matches(),"ignore Windows and beta tags");
        check(ReleaseFeed.due(1,86400001L)&&!ReleaseFeed.due(1,86400000L)&&ReleaseFeed.due(100,20),"daily interval and time rollback");
        check(ReleaseFeed.permitted(new java.net.URL(ReleaseFeed.API))&&ReleaseFeed.permitted(new java.net.URL("https://release-assets.githubusercontent.com/test")),"public GitHub host allowlist");
        check(!ReleaseFeed.permitted(new java.net.URL("http://github.com/"))&&!ReleaseFeed.permitted(new java.net.URL("https://github.com.example.org/"))&&!ReleaseFeed.permitted(new java.net.URL("https://a@github.com/")),"reject insecure and unrelated redirects");
        check(ReleaseFeed.validRange(100,200,"bytes 100-199/200")&&!ReleaseFeed.validRange(100,200,"bytes 0-199/200"),"resume requires exact byte range");
        boolean invalid=false;
        try{new ReleaseFeed("1.8.1","sha256:bad",3000);}catch(IllegalArgumentException ex){invalid=true;}
        check(invalid,"missing digest rejected");
        check(Catalog.stamp(65).equals("01:05.00"),"minute rollover");
        check(Catalog.TITLES.length==6&&Catalog.ARTISTS.length==6&&Catalog.VERSES.length==6,"demo data complete");
    }
}
