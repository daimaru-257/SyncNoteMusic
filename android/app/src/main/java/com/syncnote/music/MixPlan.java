package com.syncnote.music;

final class MixPlan {
    private MixPlan(){}
    // -1 selects a duration from the shorter track. Preserve continuous albums.
    static int overlap(int setting,long left,long right,boolean sameAlbum){
        long shorter=Math.min(left,right);
        if(setting==0||shorter<300)return 0;
        if(setting<0){
            if(sameAlbum||shorter<20000)return 0;
            return (int)Math.max(1000,Math.min(7000,shorter/25));
        }
        return (int)Math.min(Math.min(10,setting)*1000,shorter/2);
    }
}
