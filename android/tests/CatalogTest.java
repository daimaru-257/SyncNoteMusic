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
        check(Catalog.stamp(65).equals("01:05.00"),"minute rollover");
        check(Catalog.TITLES.length==6&&Catalog.ARTISTS.length==6&&Catalog.VERSES.length==6,"demo data complete");
    }
}
