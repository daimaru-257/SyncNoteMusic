using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("SyncNote Music")]
[assembly: AssemblyProduct("SyncNote Music")]
[assembly: AssemblyDescription("로컬 음악 플레이어와 싱크 가사 편집기")]
[assembly: AssemblyVersion("4.0.0.0")]
[assembly: AssemblyFileVersion("4.0.0.0")]

internal static class Program {
    internal static bool Testing,TaskProbe34;
    internal static string Home;
    internal static string Base35{get{return AppDomain.CurrentDomain.BaseDirectory;}}
    internal static bool Portable35;
    internal static int Result=0;
    internal static byte[] Read(string name){
        using(Stream stream=typeof(Program).Assembly.GetManifestResourceStream(name)){
            if(stream==null)throw new InvalidDataException(name);
            using(MemoryStream copy=new MemoryStream()){stream.CopyTo(copy);return copy.ToArray();}
        }
    }
    static Assembly Resolve(object sender,ResolveEventArgs e){
        string key=new AssemblyName(e.Name).Name;
        if(key=="TagLibSharp" || key=="Microsoft.Web.WebView2.Core" || key=="Microsoft.Web.WebView2.WinForms")
            return Assembly.Load(Read(key+".dll"));
        return null;
    }
    static bool IsExpected(string path,byte[] bytes){
        if(!File.Exists(path)||new FileInfo(path).Length!=bytes.Length)return false;
        byte[] existing=File.ReadAllBytes(path);
        for(int i=0;i<bytes.Length;i++)if(existing[i]!=bytes[i])return false;
        return true;
    }
    static string InstallLoader(){
        string dir=Path.Combine(Home,"Runtime","1.0.4402.50","x64");
        Directory.CreateDirectory(dir);
        string dest=Path.Combine(dir,"WebView2Loader.dll");
        byte[] loader=Read("WebView2Loader.dll");
        if(!IsExpected(dest,loader)){
            string tmp=Path.Combine(dir,Guid.NewGuid().ToString("N")+".tmp");
            try{
                File.WriteAllBytes(tmp,loader);
                if(File.Exists(dest))File.Replace(tmp,dest,null);else File.Move(tmp,dest);
            }catch(IOException){if(!IsExpected(dest,loader))throw;}
            finally{if(File.Exists(tmp))File.Delete(tmp);}
        }
        return dir;
    }
    internal static void Error(Exception e){
        Result=1;
        if(Testing){Console.Error.WriteLine(e.ToString());return;}
        if(Home!=null)PlayerWindow.Log40("startup");
        MessageBox.Show("SyncNote를 시작할 수 없습니다.\r\nMicrosoft Edge WebView2 런타임이 설치되어 있는지 확인해 주세요.\r\n\r\n"+e.GetBaseException().Message,
            "SyncNote",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
    [STAThread]
    static int Main(string[] args){
        System.Net.ServicePointManager.SecurityProtocol=System.Net.SecurityProtocolType.Tls12;
        if(args.Length==2&&args[0]=="--probe-ipc")return Session40.Probe(args[1]);
        if(args.Length==1&&args[0]=="--check-ipc")return Session40.Test();
        if(args.Length==1&&args[0]=="--uninstall")return Shell40.Uninstall();
        if(args.Length==1&&args[0]=="--check-exclusive")return Output31.TestSilence();
        if(args.Length==1&&args[0]=="--stems")return StemHost.Run();
        if(args.Length==1&&args[0]=="--check-stems")return StemHost.Probe();
        if(args.Length==1&&args[0]=="--check-update")return PlayerWindow.VerifyUpdate();
        if(args.Length==1&&args[0]=="--check-lrclib"){
            try{return PlayerWindow.CheckSearch27();}
            catch(Exception ex){Console.Error.WriteLine(ex.GetBaseException().Message);return 1;}
        }
        TaskProbe34=args.Length==1&&args[0]=="--check-taskbar";
        bool verifyPortable=args.Length==1&&args[0]=="--verify-portable";
        bool verify=verifyPortable||args.Length==1&&args[0]=="--verify";
        bool formats=args.Length==1&&args[0]=="--check-formats";
        Testing=TaskProbe34||formats||verify||(args.Length==1&&args[0]=="--self-test");
        try{
            AppDomain.CurrentDomain.AssemblyResolve+=Resolve;
            Portable35=(!Testing||verifyPortable)&&(Array.IndexOf(args,"--portable")>=0||File.Exists(Path.Combine(Base35,"SyncNote.portable")));
            if(verifyPortable&&!Portable35)throw new IOException("Missing portable marker");
            Home=Testing&&!verifyPortable?Path.Combine(Path.GetTempPath(),"SyncNote-Music-Check"):
                Portable35?Path.Combine(Base35,"SyncNote Data"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SyncNote Music");
            if(Portable35)Directory.CreateDirectory(Home);
            if(verifyPortable)Console.WriteLine("Portable profile: "+Home);
            if(formats)return PlayerWindow.CheckFormats();
            if(TaskProbe34){Application.EnableVisualStyles();return PlayerWindow.ProbeTask34();}
            if(!Testing&&!Session40.Primary(args))return 0;
            try{Run(InstallLoader(),verify);}finally{if(!Testing)Session40.Stop();}
        }catch(Exception ex){Error(ex);}
        return Result;
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run(string loader,bool verify){
        CoreWebView2Environment.SetLoaderDllFolderPath(loader);
        string version=CoreWebView2Environment.GetAvailableBrowserVersionString();
        if(Testing){
            Console.WriteLine("WebView2: "+version);
            Console.WriteLine("WinForms: "+typeof(WebView2).Assembly.FullName);
            string text=Encoding.UTF8.GetString(Read("SyncNote.html"));
            if(!text.Contains("window.chrome.webview.postMessage")||!text.Contains("startLibrary")||
                !text.Contains("albums.png")||!text.Contains("Microsoft Corporation. All rights reserved."))
                throw new InvalidDataException("Invalid app bundle.");
            Console.WriteLine("Embedded player: "+text.Length+" chars");
            if(verify)return;
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new PlayerWindow());
    }
}

internal sealed partial class PlayerWindow:Form{
    const string Page="https://syncnote.invalid/index.html";
    WebView2 view;
    Label status;
    bool loaded,closing,allowClose,listening40;
    Timer timeout;
    public PlayerWindow(){
        Text="SyncNote Music";
        if(!Program.Testing)HandleCreated+=delegate{if(!RecreatingHandle&&!listening40){listening40=true;Session40.Listen(this);}};
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(14,14,20);
        ForeColor=Color.White;
        StartPosition=FormStartPosition.CenterScreen;
        Rectangle area=Screen.FromPoint(Cursor.Position).WorkingArea;
        float scale;
        using(Graphics graphics=Graphics.FromHwnd(IntPtr.Zero))scale=graphics.DpiX/96f;
        Size=new Size(Math.Min((int)(1370*scale),(int)(area.Width*.95)),
                      Math.Min((int)(900*scale),(int)(area.Height*.95)));
        MinimumSize=new Size(440,420);
        status=new Label{Text="SyncNote를 여는 중…",Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,Font=new Font("Malgun Gothic",13)};
        Controls.Add(status);
        if(Program.Testing){
            ShowInTaskbar=false;Opacity=0;Program.Result=2;
            timeout=new Timer{Interval=195000};
            timeout.Tick+=delegate{Console.Error.WriteLine("Startup timed out.");Finish(3);};
            timeout.Start();
        }
    }
    void Finish(int code){
        if(timeout!=null)timeout.Stop();
        Program.Result=code;allowClose=true;
        if(!IsDisposed)BeginInvoke(new Action(Close));
    }
    protected override async void OnShown(EventArgs e){
        base.OnShown(e);if(Program.TaskProbe34)return;
        try{
            view=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor,AllowExternalDrop=true};
            Controls.Add(view);
            CoreWebView2Environment env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Home,"Profile"),new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required"));
            if(IsDisposed)return;
            await view.EnsureCoreWebView2Async(env);
            if(IsDisposed)return;
            CoreWebView2 web=view.CoreWebView2;
            web.Settings.AreDevToolsEnabled=false;
            web.Settings.AreDefaultContextMenusEnabled=false;
            web.Settings.AreBrowserAcceleratorKeysEnabled=false;
            web.Settings.IsStatusBarEnabled=false;
            web.Settings.IsZoomControlEnabled=false;
            web.Settings.IsWebMessageEnabled=true;
            web.Settings.AreHostObjectsAllowed=false;
            web.NewWindowRequested+=delegate(object s,CoreWebView2NewWindowRequestedEventArgs a){a.Handled=true;};
            web.NavigationStarting+=delegate(object s,CoreWebView2NavigationStartingEventArgs a){a.Cancel=a.Uri!=Page;};
            web.AddWebResourceRequestedFilter("https://*",CoreWebView2WebResourceContext.All);
            web.WebResourceRequested+=delegate(object s,CoreWebView2WebResourceRequestedEventArgs a){
                if(a.Request.Uri==Page){
                    a.Response=env.CreateWebResourceResponse(new MemoryStream(Program.Read("SyncNote.html"),false),
                        200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
                }else if(a.Request.Uri=="https://syncnote.invalid/albums.png"||a.Request.Uri=="https://syncnote.invalid/sea.png"||a.Request.Uri=="https://syncnote.invalid/lake.png"){
                    string file=new Uri(a.Request.Uri).AbsolutePath.Substring(1);
                    a.Response=env.CreateWebResourceResponse(new MemoryStream(Program.Read(file),false),200,"OK","Content-Type: image/png");
                }else a.Response=Response(env,a.Request.Uri);
            };
            web.WebMessageReceived+=OnMessage;
            web.NavigationCompleted+=delegate(object s,CoreWebView2NavigationCompletedEventArgs a){
                if(!a.IsSuccess){
                    if(a.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                    Program.Error(new InvalidOperationException(a.WebErrorStatus.ToString()));Finish(1);return;
                }
                loaded=true;status.Visible=false;view.BringToFront();view.Focus();
                if(Program.Testing)Console.WriteLine("Embedded page loaded.");
            };
            web.Navigate(Page);
        }catch(Exception ex){if(!IsDisposed){Program.Error(ex);Finish(1);}}
    }
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool RegisterHotKey(IntPtr window,int id,uint modifiers,uint key);
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool UnregisterHotKey(IntPtr window,int id);
    static readonly string[] mediaCommands={"nexttrack","previoustrack","stop","toggle"};
    int registeredKeys;
    void ReleaseMediaKeys(){
        while(registeredKeys>0)UnregisterHotKey(Handle,6400 + --registeredKeys);
    }
    void SetMediaKeys(bool enable){
        ReleaseMediaKeys();
        if(enable&&!Program.Testing){
            for(int i=0;i<mediaCommands.Length;i++){
                if(!RegisterHotKey(Handle,6400+i,0x4000,(uint)(0xB0+i))){ReleaseMediaKeys();break;}
                registeredKeys++;
            }
        }
        Send(new{type="keys26",enabled=registeredKeys>0,failed=enable&&registeredKeys==0});
    }
    protected override void WndProc(ref Message m){
        if(TaskMessage34(ref m))return;
        if(m.Msg==0x0312&&loaded&&(registeredKeys>0||Program.Testing)){
            int index=(int)m.WParam-6400;
            if(index>=0&&index<(Program.Testing?mediaCommands.Length:registeredKeys)){Send(new{type="media26",action=mediaCommands[index]});return;}
        }
        base.WndProc(ref m);
    }
    protected override void OnHandleDestroyed(EventArgs e){
        ReleaseTask34();ReleaseMediaKeys();
        base.OnHandleDestroyed(e);
    }
    void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Page)return;
        string msg=e.TryGetWebMessageAsString();
        if(msg=="keys26:on"||msg=="keys26:off"){SetMediaKeys(msg=="keys26:on");return;}
        if(Program.Testing&&msg=="testTask34"){
            Message button=Message.Create(Handle,0x111,(IntPtr)((0x1800<<16)|7301),IntPtr.Zero);
            WndProc(ref button);return;
        }
        if(Program.Testing&&msg=="testMedia26"){
            Message testKey=Message.Create(Handle,0x0312,(IntPtr)6402,IntPtr.Zero);
            WndProc(ref testKey);return;
        }
        if(msg!=null&&msg.StartsWith("link27:",StringComparison.Ordinal)){CallBridge27(msg.Substring(7));return;}
        if(msg.StartsWith("manage28:")){Manage(msg.Substring(9));return;}
        if(msg.StartsWith("pcm34:")){Write34(msg.Substring(6));return;}
        if(msg.StartsWith("desk28:")){DesktopCommand(msg.Substring(7));return;}
        if(Commands(msg,e))return;
        if(Program.Testing&&msg.StartsWith("snap:")){Snapshot(msg.Substring(5));return;}
        if(Program.Testing&&msg=="probe"){Probe();return;}
        if(Program.Testing&&msg.StartsWith("log:")){Console.WriteLine(msg);return;}
        if(Program.Testing&&msg.StartsWith("failed ",StringComparison.Ordinal)){
            Console.Error.WriteLine(msg);Finish(4);return;
        }
        if(!msg.StartsWith("save\n",StringComparison.Ordinal))return;
        int split=msg.IndexOf('\n',5);
        if(split<5)return;
        int split2=msg.IndexOf('\n',split+1);if(split2<0)return;
        string key=msg.Substring(5,split-5),name=msg.Substring(split+1,split2-split-1),text=msg.Substring(split2+1);
        foreach(char c in Path.GetInvalidFileNameChars())name=name.Replace(c,'_');
        if(name.Length>190||!name.EndsWith(".lrc",StringComparison.OrdinalIgnoreCase))name="SyncNote_sync.lrc";
        if(Program.Testing){
            try{
                string probe=Path.Combine(Program.Home,"check-"+Guid.NewGuid().ToString("N")+".lrc");
                WriteLyrics(probe,text);
                string check=File.ReadAllText(probe,Encoding.UTF8);
                if(check!=text||!check.Contains("[00:01.10]우리의 여름이 저물어")||!check.Contains("[00:02.70]<00:02.70>마지<00:03.05>막"))throw new InvalidDataException("LRC timestamp or UTF-8 content failed.");
                File.Delete(probe);
                Console.WriteLine("Demo decoding, media seek, lyric change, +100 ms adjustment, native save bridge, and UTF-8 Enhanced LRC readback OK.");
                Finish(0);
            }catch(Exception ex){Program.Error(ex);Finish(5);}
            return;
        }
        BeginInvoke(new Action(delegate{SaveLyrics(key,name,text);}));
    }
    static void WriteLyrics(string path,string text){
        AtomicText(path,text);
    }
    void SaveLyrics(string key,string name,string text){
        bool ok=false;
        try{
            using(SaveFileDialog picker=new SaveFileDialog()){
                picker.Title="싱크 가사 저장";picker.Filter="LRC 가사 파일 (*.lrc)|*.lrc";picker.DefaultExt="lrc";
                picker.AddExtension=true;picker.OverwritePrompt=true;picker.RestoreDirectory=true;picker.FileName=name;
                Song song;catalog.TryGetValue(key,out song);
                if(song!=null)picker.InitialDirectory=song.folder;
                if(picker.ShowDialog(this)==DialogResult.OK){
                    if(!picker.FileName.EndsWith(".lrc",StringComparison.OrdinalIgnoreCase))
                        throw new IOException("파일 확장자를 .lrc로 지정하세요.");
                    BackupLyrics(song,picker.FileName);
                    WriteLyrics(picker.FileName,text);ok=true;
                    if(song!=null){
                        library.bindings[key]=picker.FileName;song.sub=picker.FileName;song.lyric=Path.GetFileName(song.sub);song.revision=song.tags.stamp+"-"+File.GetLastWriteTimeUtc(song.sub).Ticks+"-"+song.lyric;WriteDb();
                        Send(new{type="linked",key=key,lyric=song.lyric,revision=song.revision});
                    }
                }
            }
        }catch(Exception ex){MessageBox.Show(this,"가사를 저장할 수 없습니다.\r\n"+ex.Message,"SyncNote",MessageBoxButtons.OK,MessageBoxIcon.Error);}
        if(!IsDisposed)view.CoreWebView2.PostWebMessageAsString(ok?"saved":"cancelled");
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        base.OnFormClosing(e);
        if(writing28&&!allowClose){e.Cancel=true;Notify("파일 저장이 끝난 뒤 종료하세요.");return;}
        if(!allowClose&&loaded&&e.CloseReason==CloseReason.UserClosing){
            if(trayClose&&!exitRequested&&!Program.Testing){e.Cancel=true;Hide();return;}
            e.Cancel=true;
            if(!closing){closing=true;BeginInvoke(new Action(CheckChanges));}
        }
    }
    async void CheckChanges(){
        bool ask=true;
        try{ask=await view.CoreWebView2.ExecuteScriptAsync("saveSession28(true);backupDraft28();flushHistory();stash();Boolean(window.labPending30() || !keepDraft() || wordChanged() || dirty || (document.getElementById('editor').open && document.getElementById('raw').value !== doc.raw) || document.getElementById('single').open)")!="false";}catch{}
        if(IsDisposed)return;
        if(ask&&MessageBox.Show(this,"저장하지 않은 가사 수정 내용이 있을 수 있습니다.\r\n저장하지 않고 종료하시겠어요?","SyncNote",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes){
            closing=false;exitRequested=false;restart28=false;return;
        }
        try{
          string prefs=await view.CoreWebView2.ExecuteScriptAsync("JSON.stringify(collectSettings28())");
          if(prefs!="null")Snapshot28(new Request28{op="saveSettings",content=json.Deserialize<string>(prefs)});
        }catch{}
        allowClose=true;Close();
    }
    protected override void Dispose(bool disposing){
        if(disposing){if(timeout!=null)timeout.Dispose();Stop31();StopStems();Dispose34();DisposeDesktop();}
        base.Dispose(disposing);
    }
}
