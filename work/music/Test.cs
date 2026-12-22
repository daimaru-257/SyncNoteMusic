using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
internal sealed partial class PlayerWindow{
    internal static int CheckFormats(){
        int failed=0;
        var dir=Path.Combine(Program.Home,"Formats");
        if(!Directory.Exists(dir))return 2;
        foreach(var sample in Directory.EnumerateFiles(dir,"sample.*")){
          string ext=Path.GetExtension(sample);
          if(!Taggable(ext.Substring(1)))continue;
          string work=Path.Combine(dir,Guid.NewGuid().ToString("N")+ext);
          try{
            var original=File.ReadAllBytes(sample);
            File.WriteAllBytes(work,original);
            var song=new Song(work,new Sources(),new System.Collections.Generic.Dictionary<string,TagIndex>());
            var p=new Request28{title="테스트",album="여름",artist="서하",genre="Pop",albumArtist="서하",number=3,art=true};
            ChangeSong(song,p,DemoCover28(),null);
            var changed=new Song(work,new Sources(),new System.Collections.Generic.Dictionary<string,TagIndex>());
            if(changed.title!=p.title||changed.genre!=p.genre||!changed.cover)throw new IOException("Tag scan mismatch");
            string copy=Directory.GetFiles(ArchiveFolder("Audio",song))[0];
            ChangeSong(changed,p,null,copy);
            if(!System.Linq.Enumerable.SequenceEqual(original,File.ReadAllBytes(work)))throw new IOException("Restore mismatch");
            Console.WriteLine(ext+" tags, artwork and byte-for-byte restoration OK");
          }catch(Exception e){Console.WriteLine(ext+" "+e.Message);failed++;}
          finally{if(File.Exists(work))File.Delete(work);}
        }
        return failed;
    }
    static byte[] DemoCover28(){
        using(var img=Image.FromStream(new MemoryStream(Program.Read("albums.png"))))
        using(var bmp=new Bitmap(240,240))
        using(var ms=new MemoryStream()){
           using(var g=Graphics.FromImage(bmp))g.DrawImage(img,new Rectangle(0,0,240,240),new Rectangle(0,0,img.Width/3,img.Height/2),GraphicsUnit.Pixel);
           bmp.Save(ms,System.Drawing.Imaging.ImageFormat.Png);return ms.ToArray();
        }
    }
    async void Snapshot(string name){
        try{
            if(name=="compact")ClientSize=new Size(1000,620);
            if(name=="narrow")ClientSize=new Size(720,620);
            if(name=="tinySystem40"||name=="tinyVault35"||name=="tinyPlay34"||name=="tinyDetail34"||name=="tinyRange33"||name=="tinyShelf33"||name=="tinyHub32"||name=="tinyFind32"||name=="tinyHome32"||name=="tinyStage31"||name=="tinyLab30"||name=="tinyAuto30"||name=="tinyOnline27"||name=="tinyReceive27"||name=="tinyStats26"||name=="tinyRule26"||name=="tinySound26"||name=="tinyBeat"||name=="tinyMaker"||name=="tinyEq"||name=="tinyEdit"||name=="tinySmart")ClientSize=new Size(480,520);
            if(name=="compactSmart")ClientSize=new Size(1000,620);
            if(name=="normal"||name=="normalSmart")ClientSize=new Size(1350,840);
            await Task.Delay(380);
            using(var f=new FileStream(Path.Combine(Program.Home,Path.GetFileName(name)+".png"),FileMode.Create)){
                await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            Console.WriteLine("Screen "+name+" "+view.Width+"x"+view.Height);
            Send(new{type="snapped"});
        }catch(Exception ex){Program.Error(ex);Finish(7);}
    }
    void Probe(){
        var dir=Directory.CreateDirectory(Path.Combine(Program.Home,"Test Music","테스트 앨범")).FullName;
        using(var f=new BinaryWriter(File.Create(Path.Combine(dir,"음원 01.wav")))){
            int n=44100*4;
            f.Write(Encoding.ASCII.GetBytes("RIFF"));f.Write(36+2*n);f.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
            f.Write(16);f.Write((short)1);f.Write((short)1);f.Write(44100);f.Write(88200);f.Write((short)2);f.Write((short)16);
            f.Write(Encoding.ASCII.GetBytes("data"));f.Write(2*n);
            for(int j=0;j<n;j++)f.Write((short)(Math.Sin(440.0*j/44100*2*Math.PI)*4000));
        }
        File.WriteAllText(Path.Combine(dir,"음원 01.lrc"),"[00:00.50]시작\n[00:01.00]우리의 여름이 저물어\n[00:02.50]<00:02.50>마지<00:02.85>막");
        using(var bmp=new Bitmap(60,60))bmp.Save(Path.Combine(dir,"cover.png"),System.Drawing.Imaging.ImageFormat.Png);
        AddPaths(new[]{Path.GetDirectoryName(dir)});
    }
}
