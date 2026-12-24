package com.syncnote.music;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import java.util.Locale;
import java.text.Normalizer;

// Local, read-only metadata import. Never scan compressed audio as text.
final class LyricInput {
    static final int LIMIT=2*1024*1024;
    static String key(String name){
        return Normalizer.normalize(name,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
            .replaceFirst("^\\s*\\d{1,3}[\\s._-]+","")
            .replaceFirst("[\\s._-]+(?:ko|ja|en|kor|jpn|kr|jp|lyrics|가사)$","")
            .replaceAll("[^\\p{L}\\p{N}]","");
    }
    static String decode(byte[] data){
        if(data.length>=2&&((data[0]==-1&&data[1]==-2)||(data[0]==-2&&data[1]==-1)))return new String(data,StandardCharsets.UTF_16);
        try{return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data)).toString();}
        catch(CharacterCodingException ignored){}
        // Reject malformed sequences. Prefer Hangul/kana over accidental CJK or half-width kana.
        double best=Double.NEGATIVE_INFINITY;String choice=null;
        for(String charset:new String[]{"EUC-KR","Shift_JIS","GB18030","windows-949"}){
            try{
                String s=Charset.forName(charset).newDecoder().decode(ByteBuffer.wrap(data)).toString();
                int score=0,n=0;
                for(int i=0;i<s.length();i++){
                    char c=s.charAt(i);if(c<128)continue;n++;
                    if(c>='\uac00'&&c<='\ud7a3')score+=5;
                    else if(c>='\u3041'&&c<='\u30fa')score+=8;
                    else if(c>='\u4e00'&&c<='\u9fff')score+=2;
                    else if(c>='\uff61'&&c<='\uff9f')score-=3;
                    else if(Character.isISOControl(c)||Character.getType(c)==Character.PRIVATE_USE)score-=10;
                }
                double value=(double)score/Math.max(1,n);
                if(charset.equals("windows-949"))value-=3.5;
                if(charset.equals("GB18030")&&s.matches("(?s).*[简体汉语这爱听译词们时会来个说见测过对风为样].*"))value+=4;
                if(value>best){best=value;choice=s;}
            }catch(CharacterCodingException|UnsupportedCharsetException ignored){}
        }
        if(choice==null)throw new IllegalArgumentException("Invalid encoding");
        return choice;
    }
    static int size(DataInputStream in,boolean syncSafe)throws IOException{
        int value=0;
        for(int i=0;i<4;i++){
            int b=in.readUnsignedByte();
            if(syncSafe&&b>127)throw new IOException();
            value=(value<<(syncSafe?7:8))|b;
        }
        if(value<0)throw new IOException();
        return value;
    }
    static void skip(DataInputStream in,int n)throws IOException{
        if(n<0||n>32*1024*1024)throw new IOException();
        while(n>0){int s=in.skipBytes(n);if(s==0)throw new EOFException();n-=s;}
    }
    static String read(InputStream stream)throws IOException{
        DataInputStream in=new DataInputStream(new BufferedInputStream(stream));
        int type=in.readInt();
        if(type==0x664c6143){
            for(int i=0;i<100;i++){
                int b=in.readUnsignedByte(),n=(in.readUnsignedByte()<<16)|in.readUnsignedShort();
                if((b&127)==4)return vorbis(in,n);
                if(b>=128)break;
                skip(in,n);
            }
        }else if(type==0x49443303||type==0x49443304){
            in.readByte();int flags=in.readUnsignedByte();
            if((flags&0xc0)!=0)return "";
            int rest=size(in,true);if(rest>32*1024*1024)return "";
            String fallback="";
            for(int i=0;rest>=10&&i<2048;i++){
                int id=in.readInt();if(id==0)break;
                int n=size(in,type==0x49443304),bits=in.readUnsignedShort();
                if(n>rest-10)break;rest-=10+n;
                if((id!=0x55534c54&&id!=0x54585858)||n<5||n>LIMIT||(bits&0xff)!=0){skip(in,n);continue;}
                byte[] bytes=new byte[n];in.readFully(bytes);
                int enc=bytes[0],start=id==0x55534c54?4:1;
                if(enc<0||enc>3)continue;
                String s=new String(bytes,start,n-start,new Charset[]{StandardCharsets.ISO_8859_1,StandardCharsets.UTF_16,StandardCharsets.UTF_16BE,StandardCharsets.UTF_8}[enc]);
                int end=s.indexOf('\0');if(end<0)continue;
                if(start==1&&!lyricKey(s.substring(0,end)))continue;
                String text=s.substring(end+1).replace("\0","").replace("\ufeff","").trim();
                if(text.contains("[")&&text.contains(":"))return text;
                if(!text.isEmpty())fallback=text;
            }
            return fallback;
        }
        return "";
    }
    static boolean lyricKey(String s){
        return s.toUpperCase(Locale.ROOT).matches("LYRICS|UNSYNCEDLYRICS|SYNCEDLYRICS|LRC");
    }
    static String vorbis(DataInputStream in,int remaining)throws IOException{
        if(remaining<8)return "";
        int vendor=Integer.reverseBytes(in.readInt());
        if(vendor<0||vendor>remaining-8)return "";
        skip(in,vendor);remaining-=vendor+8;
        int count=Integer.reverseBytes(in.readInt());
        String fallback="";
        for(int i=0;i<count&&i<10000&&remaining>=4;i++){
            int n=Integer.reverseBytes(in.readInt());
            if(n<0||n>remaining-4)break;
            remaining-=n+4;
            if(n>LIMIT){skip(in,n);continue;}
            byte[] bytes=new byte[n];in.readFully(bytes);
            int p=0;while(p<n&&p<20&&bytes[p]!='=')p++;
            if(p==n||p>=20||!lyricKey(new String(bytes,0,p,StandardCharsets.US_ASCII)))continue;
            String text=new String(bytes,p+1,n-p-1,StandardCharsets.UTF_8).trim();
            if(text.contains("[")&&text.contains(":"))return text;
            if(!text.isEmpty())fallback=text;
        }
        return fallback;
    }
}
