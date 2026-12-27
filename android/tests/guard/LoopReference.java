package com.syncnote.music;

import java.io.*;
import java.nio.*;
import java.nio.file.*;

/** Offline reference for the bundled mono WAV, independent of device clock and codec timestamps. */
public final class LoopReference {
    static long frame(int ms){return (ms*22050L+999)/1000;}
    public static void main(String[] args)throws Exception{
        ByteBuffer wav=ByteBuffer.wrap(Files.readAllBytes(Paths.get("build/assets/demo1.wav"))).order(ByteOrder.LITTLE_ENDIAN);
        if(wav.getInt(24)!=22050||wav.getShort(22)!=1)throw new IOException("demo format");
        int a=Integer.parseInt(args[0]),b=Integer.parseInt(args[1]);
        float rate=Float.parseFloat(args[2]);
        long produced=0;
        try(OutputStream file=new BufferedOutputStream(Files.newOutputStream(Paths.get(args[3])))){
            for(int at=a;at<b;){
                int end=b-a<=30000||b-at<2000?b:at+1000;
                short[] x=new short[(int)(frame(end)-frame(at))];
                wav.position((int)(44+frame(at)*2));wav.asShortBuffer().get(x);
                long to=Math.round((frame(end)-frame(a))/(double)rate);
                short[] y=LoopAudio.part(x,1,22050,(int)(to-produced),at==a,end==b,()->false);
                for(short s:y){file.write(s);file.write(s>>>8);}
                produced+=y.length;
                at=end;
            }
        }
    }
}
