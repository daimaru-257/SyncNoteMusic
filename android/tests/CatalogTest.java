package com.syncnote.music;
import java.nio.charset.*;
public final class CatalogTest {
    static void check(boolean v,String label){if(!v)throw new AssertionError(label);System.out.println("PASS "+label);}
    public static void main(String[] args){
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
