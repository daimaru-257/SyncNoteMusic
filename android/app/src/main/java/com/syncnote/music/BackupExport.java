package com.syncnote.music;
import java.io.*;
import java.util.UUID;

// A file picker can stay open across multiple rotations of the local backups.
// Only export the snapshot the user actually requested, never a newer slot.
final class BackupExport {
    static File pending(File directory,String token)throws IOException{
        if(token==null||!token.matches("[0-9a-f]{32}"))throw new IOException("No pending backup");
        return new File(directory,"backup-"+token+".zip");
    }
    static String prepare(File directory,File snapshot)throws IOException{
        String token=UUID.randomUUID().toString().replace("-","");
        File target=pending(directory,token);
        try(InputStream input=new FileInputStream(snapshot);OutputStream output=new FileOutputStream(target)){
            byte[] block=new byte[65536];
            int n;
            while((n=input.read(block))!=-1)output.write(block,0,n);
        }catch(IOException bad){target.delete();throw bad;}
        return token;
    }
    static void discard(File directory,String token){
        try{pending(directory,token).delete();}catch(IOException ignored){}
    }
}
