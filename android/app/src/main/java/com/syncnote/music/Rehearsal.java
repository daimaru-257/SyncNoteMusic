package com.syncnote.music;

// One live practice run. Times are in ms. Speeds use integer percentages to avoid drift.
final class Rehearsal {
    final int limit,rest,step,base;
    int round=1,delay;
    Rehearsal(int count,int lead,int gap,int increment,int percent){
        limit=Math.min(99,Math.max(0,count));
        delay=1000*Math.min(10,Math.max(0,lead));
        rest=1000*Math.min(30,Math.max(0,gap));
        step=Math.min(25,Math.max(0,increment));
        base=Math.min(200,Math.max(50,percent));
    }
    float speed(){return Math.min(200L,base+(long)(round-1)*step)/100f;}
    boolean advance(){
        if(limit>0&&round>=limit)return false;
        round++;delay=rest;return true;
    }
    static boolean headset(int type){
        return type==3||type==4||type==7||type==8||type==22||type==23||type==26||type==27||type==30;
    }
}
