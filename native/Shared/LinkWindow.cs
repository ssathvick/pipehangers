using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace PHS.PlantLink
{
    public sealed class LinkWindow : Form
    {
        readonly Func<bool,ITarget> select;
        readonly Func<bool> idle;
        readonly Timer timer=new Timer {Interval=4000};
        readonly TextBox code=new TextBox {ReadOnly=true,Width=292};
        readonly Label header=new Label {AutoSize=true,MaximumSize=new Size(570,0)};
        readonly Label message=new Label {AutoSize=true,MaximumSize=new Size(570,0),ForeColor=Color.DarkBlue};
        readonly ComboBox parts=Combo(),links=Combo();
        readonly NumericUpDown angle=new NumericUpDown {Minimum=-360,Maximum=360,DecimalPlaces=3,Width=94};
        readonly CheckBox fields=new CheckBox {AutoSize=true,Text="Use project PHS metadata fields"};
        readonly TextBox mark=new TextBox {Width=265,MaxLength=96},grade=new TextBox {Width=265,MaxLength=96};
        readonly Button generate=Btn("New code"),fetch=Btn("Fetch project"),map=Btn("Bind selected"),
            start=Btn("Start sync"),push=Btn("Update part"),stop=Btn("Disconnect");
        readonly string host;
        readonly Button manage=Btn("Manage assembly"),demo=Btn("Plugin demo");
        ManagedWindow managed;
        Cloud cloud;
        Sync sync;
        bool busy,halted,editing,closing;
        static ComboBox Combo() {return new ComboBox {DropDownStyle=ComboBoxStyle.DropDownList,Width=545,DropDownWidth=705};}
        static Button Btn(string s) {
            var primary=s=="New code"||s=="Start sync"||s=="Update part";
            var btn=new Button {Text=s,AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,
                FlatStyle=FlatStyle.Flat, Padding=new Padding(7,3,7,3),Cursor=Cursors.Hand,
                BackColor=primary?Color.FromArgb(0,99,114):Color.White,
                ForeColor=primary?Color.White:Color.FromArgb(20,54,78)};
            btn.FlatAppearance.BorderColor=primary?btn.BackColor:Color.FromArgb(185,201,215);
            btn.EnabledChanged+=(sender,args)=>{if(primary)btn.BackColor=btn.Enabled?Color.FromArgb(0,99,114):Color.FromArgb(233,240,244);};
            return btn;
        }
        static Label Section(string text) {
            var title=Caption(text);
            title.Font=new Font("Segoe UI",10,FontStyle.Bold);
            title.Margin=new Padding(3,11,3,4);
            return title;
        }
        static Label Caption(string s) {return new Label {Text=s,AutoSize=true,Margin=new Padding(3,6,3,3),MaximumSize=new Size(565,0)};}
        public LinkWindow(string hostName,string units,Func<bool,ITarget> selectObject,Func<bool> isIdle,bool forceMetadata,Func<string,IAssemblyStore> factory=null)
        {
            host=hostName; select=selectObject; idle=isIdle;
            Text="PHS Plant Link   /   "+host+"   /   Pilot";
            Font=new Font("Segoe UI",10);
            AutoScaleMode=AutoScaleMode.Font;
            ClientSize=new Size(620,739);
            BackColor=Color.White;
            ForeColor=Color.FromArgb(24,51,72);
            message.ForeColor=Color.FromArgb(0,94,101);
            message.Margin=new Padding(3,7,3,2);
            header.ForeColor=message.ForeColor;
            code.Font=new Font("Consolas",10);
            MinimumSize=new Size(480,435);
            var panel=new FlowLayoutPanel {Dock=DockStyle.Fill,AutoScroll=true,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(15)};
            Controls.Add(panel);
            Action<Control[]> row=controls=>{
                var flow=new FlowLayoutPanel {AutoSize=true,WrapContents=false,Margin=Padding.Empty};
                flow.Controls.AddRange(controls);panel.Controls.Add(flow);
            };
            panel.Controls.Add(new Label {Text="PHS    /    Plant Link     ·     "+host,Font=new Font("Segoe UI",13,FontStyle.Bold),
                Width=566,Height=46,TextAlign=ContentAlignment.MiddleLeft,Padding=new Padding(12,0,0,0),
                BackColor=Color.FromArgb(16,48,72),ForeColor=Color.White});
            row(new Control[]{Section("01    Pair a private project"),manage,demo});
            demo.Click+=(sender,args)=>{
                using(var dialog=new OpenFileDialog{Title="Training only | Choose Download inputs from Demo mode / Plugins",
                    Filter="PHS demo inputs (*.json)|*.json",Multiselect=false,RestoreDirectory=true}){
                    if(dialog.ShowDialog(this)!=DialogResult.OK)return;
                    try{
                        var report=PluginDemo.Run(dialog.FileName);
                        MessageBox.Show(this,"Training snapshot only. No native or cloud project changes.\n"+
                            "Download fresh inputs after changing approvals.\n\n"+String.Join("\n",report),
                            host+" / "+report.Length+" simulated connections");
                    }catch(Exception){
                        MessageBox.Show(this,"Cannot validate this demo. Download current inputs from Demo mode / Plugins.",
                            "PHS demo",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                    }
                }
            };
            panel.Controls.Add(Caption("Enter the code in PHS Link in PHS Draw or CAD. Keep the code private."));
            row(new Control[]{generate,code,fetch});
            panel.Controls.Add(header);
            panel.Controls.Add(Section("02    Map supports"));
            panel.Controls.Add(Caption("Select a native support, then choose its matching PHS component here."));
            panel.Controls.Add(parts);
            fields.Checked=forceMetadata; fields.Enabled=!forceMetadata;
            row(new Control[]{Caption("Plan angle (°)"),angle,fields});
            panel.Controls.Add(Caption(units+"  Enter the rotation from east towards north. Current points become anchors."));
            row(new Control[]{map,start,stop});
            panel.Controls.Add(Section("03    Linked components"));
            panel.Controls.Add(links);
            var partCaption=Caption("Part number");partCaption.AutoSize=false;partCaption.Size=new Size(265,20);
            row(new Control[]{partCaption,Caption("Material grade")});
            row(new Control[]{mark,grade});
            row(new Control[]{push});
            manage.Visible=factory!=null;
            manage.Click+=(sender,args)=>{
                if(managed!=null){managed.Activate();return;}
                managed=new ManagedWindow(host,factory,idle);
                managed.FormClosed+=(owner,eventArgs)=>{managed=null;if(!closing)State();};
                managed.Show(this);State();
            };
            panel.Controls.Add(message);
            panel.Controls.Add(Caption("Use a test model. Confirm changes, constraints and grades before issue. Save in the host. Rebind after closing or disconnecting."));
            generate.Click+=(o,e)=>{cloud=new Cloud();code.Text=cloud.Code;message.Text="Pair this code, then fetch.";State();};
            fetch.Click+=async(o,e)=>await Run(async()=>{
                var result=await cloud.Exchange(0,null);
                if(closing)return;
                sync=new Sync(cloud,result);
                header.Text=result.tag+"   /   v"+result.revision+"   /   "+result.project;
                parts.Items.AddRange(result.parts.Where(p=>p.id!="pipe").Cast<object>().ToArray());
                if(parts.Items.Count>0)parts.SelectedIndex=0;
                message.Text="Confirm tag, units, object and component identity before mapping.";
            });
            map.Click+=async(o,e)=>await Run(()=>{
                if(!idle()) throw new InvalidOperationException("Finish the active command and return to the original document.");
                var b=sync.Bind((Component)parts.SelectedItem,select(fields.Checked),(double)angle.Value);
                links.Items.Add(b); links.SelectedItem=b;
                parts.Items.Remove(b.Part);
                if(parts.Items.Count>0)parts.SelectedIndex=0;
                message.Text="Bound "+b.Target.Key+" at "+angle.Value+"°. Check mappings before starting.";
                return Task.FromResult(true);
            });
            links.SelectedIndexChanged+=(o,e)=>ShowPart();
            mark.TextChanged+=Edited; grade.TextChanged+=Edited;
            start.Click+=async(o,e)=>{
                if(MessageBox.Show(this,"Start two-way sync with "+sync.Snapshot.tag+" for "+links.Items.Count+" mapped object(s)?\n\nPHS initializes mapped metadata, replacing any current values. Positions use relative moves. Edits save to the cloud and reset approvals. Check your units and use a disposable model.","Confirm PHS mapping",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes)
                    await Run(Tick,true);
            };
            push.Click+=async(o,e)=>{
                await Run(async()=>{
                    if(!idle()){message.Text="Finish the active command first.";return;}
                    sync.Stage((Binding)links.SelectedItem,mark.Text,grade.Text);
                    editing=false;
                    await Tick();
                },true);
            };
            stop.Click+=async(o,e)=>await Disconnect();
            timer.Tick+=async(o,e)=>{if(!busy&&!editing&&sync!=null&&sync.Live)await Run(Tick,true);};
            FormClosed+=(o,e)=>{closing=true;timer.Dispose();if(sync!=null)sync.End();var c=cloud;cloud=null;if(c!=null)Revoke(c);};
            State();
        }
        static async void Revoke(Cloud c) {try{await c.Stop();}catch{c.Dispose();}}
        void Edited(object sender,EventArgs e) {
            if(!busy&&sync!=null&&sync.Live) {
                editing=true;message.Text="Sync paused while editing. Update this part or disconnect.";State();
            }
        }
        void ShowPart() {
            var b=links.SelectedItem as Binding;
            if(b==null)return;
            mark.Text=b.Part.label; grade.Text=b.Part.material;
            editing=false;State();
        }
        void State() {
            bool running=sync!=null&&sync.Live,canBind=sync!=null&&!running&&!halted&&!busy;
            generate.Enabled=cloud==null&&!busy&&managed==null;
            manage.Enabled=cloud==null&&!busy;
            demo.Enabled=manage.Enabled&&managed==null;
            fetch.Enabled=cloud!=null&&sync==null&&!busy;
            start.Enabled=canBind&&links.Items.Count>0;
            map.Enabled=canBind&&parts.SelectedItem!=null;
            stop.Enabled=cloud!=null&&!busy;
            parts.Enabled=angle.Enabled=canBind;
            links.Enabled=!busy&&!editing;
            mark.ReadOnly=grade.ReadOnly=!running||busy;
            push.Enabled=running&&!busy&&editing&&!String.IsNullOrWhiteSpace(mark.Text);
        }
        async Task Run(Func<Task> work,bool critical=false) {
            if(busy||closing)return;
            busy=true;State();
            try {await work();}
            catch(Exception ex) {
                if(closing)return;
                if(critical) {halted=true;timer.Stop();sync.End();}
                message.Text=(critical?"Sync stopped. Review both models and disconnect. ":"")+ex.GetBaseException().Message;
            }
            finally {busy=false;if(!closing)State();}
        }
        async Task Tick() {
            if(!idle()){message.Text="Waiting for the original document and an idle host.";return;}
            string status=await sync.Tick();
            if(closing)return;
            header.Text=sync.Snapshot.tag+"   /   v"+sync.Snapshot.revision+"   /   "+sync.Snapshot.project;
            message.Text=status+"   /   "+DateTime.Now.ToLongTimeString()+"   /   "+links.Items.Count+" mapped";
            var i=links.SelectedIndex;
            if(i>=0&&status!="In sync") {links.Items[i]=links.Items[i];ShowPart();}
            timer.Start();
        }
        async Task Disconnect() {
            await Run(async()=>{
                timer.Stop();
                if(sync!=null)sync.End();
                var c=cloud;cloud=null;
                try {await c.Stop(); message.Text="Disconnected. Save your native model.";}
                catch {message.Text="Locally stopped. Check or revoke the link in PHS.";}
                if(closing)return;
                sync=null;halted=editing=false;
                links.Items.Clear();parts.Items.Clear();header.Text=code.Text=mark.Text=grade.Text="";
            });
        }
    }
}
