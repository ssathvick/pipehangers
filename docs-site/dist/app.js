'use strict'
const $=s=>document.querySelector(s), base='https://pipehangers.co.in/'
const groups=['Start here','Catalogue & selection','Cloud projects','PHS Draw','PHS CAD','Sheets & materials','Engineering tools','Desktop connections','Catalogue staff','Technical approvals','Demo & simulation','Help & terminology','PHS SupportIQ']
const glyph=['Compass','Box','Cloud','DraftingCompass','Layers','ClipboardList','Settings2','Cable','Users','ClipboardCheck','Boxes','CircleHelp','FileText']
const guides=(manual+'\n%%\n'+iqManual+'\n%%\n'+workbenchManual).split('\n%%\n').map((raw,n)=>{
 const [head,...body]=raw.split('\n'),[id,g,title,route,intro]=head.split('|')
 const sections=[]
 for(const line of body){if(line.startsWith('## '))sections.push({title:line.slice(3),lines:[]});else if(line)sections.at(-1).lines.push(line)}
 return {id,g:+g,title,route,intro,sections,n}
})
const by=Object.fromEntries(guides.map(g=>[g.id,g])), txt=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const ext=route=>base+(route.startsWith('/')?route.slice(1):route?'#'+route:'')
const external=' target="_blank" rel="noopener"'
const fmt=s=>txt(s).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\(#(@?)([^)]*)\)/g,(_,title,isApp,id)=>'<a href="'+(isApp?ext(id):'#'+id)+'"'+(isApp?external:'')+'>'+title+(isApp?' ↗':'')+'</a>')
const ico=i=>icons[glyph[i]]
const paths=[
 ['SupportIQ team','From enquiry to handover','supportiq','iq-workbench','iq-workbook','iq-help'],
 ['Catalogue user','Find the right support','catalog','model','select','compare'],
 ['Project engineer','Prepare a drawing','draw','cad','bom','projects'],
 ['Product designer','Create or revise a listing','add','edit','visibility','register'],
 ['Product manager','Review a submission','approve','return','excel','mounts']
]
const ease=matchMedia('(prefers-reduced-motion: reduce)').matches
let clean=null,seq=0,role=1,active=null,figs=[],anchors=[],lastKey=''
const main=$('#main'),search=$('#search'),query=$('#query'),nav=$('#nav'),light=$('#light')
function read(key,fallback){try{return JSON.parse(localStorage.getItem('phs-guide-v1-'+key))??fallback}catch{return fallback}}
function save(key,val){try{localStorage.setItem('phs-guide-v1-'+key,JSON.stringify(val))}catch{}}
function list(g){return guides.filter(d=>d.g===g).map(d=>'<a href="#'+d.id+'" '+(d.id===active?'aria-current="page"':'')+'>'+txt(d.title)+'</a>').join('')}
function tree(){
 return '<a class="all" href="#home">'+icons.House+' Guide home</a>'+groups.map((s,g)=>'<details '+(by[active]?.g===g?'open':'')+'><summary>'+ico(g)+txt(s)+icons.ChevronDown+'</summary>'+list(g)+'</details>').join('')
}
function closeBtns(id){return '<button aria-label="Close" data-close="'+id+'">'+icons.X+'</button>'}
function routePath(){
 const p=paths[role]
 $('#path').innerHTML='<div class="roles">'+paths.map((r,i)=>'<button data-role="'+i+'" aria-pressed="'+(i===role)+'">'+r[0]+'</button>').join('')+'</div><div class="journey">'+p.slice(2).map((id,i)=>'<a href="#'+id+'"><small>0'+(i+1)+'</small><b>'+txt(by[id].title.replace(/^.+? • /,''))+'</b>'+icons.ChevronRight+'</a>').join('')+'</div>'
}
function home(){
 const resume=by[read('recent','')]
 main.innerHTML='<div class="wrap front"><section class="hero"><div class="lead"><span class="eyebrow"><i></i> PIPE HANGERS &amp; SUPPORTS</span><h1>Learn to use PHS<span>.</span></h1><p>From choosing a pipe support to checking a finished drawing. Follow illustrated guides for your role.</p><div class="actions"><a class="orange" href="#start">'+icons.Play+' Start the 10-minute tour</a><a href="#topics">All '+guides.length+' guides ↓</a></div></div>'+
 '<div class="viewer"><div class="model" tabindex="0" role="img" aria-label="3D product. Rotate by dragging or using arrow keys."></div><div class="choices"><button data-code="H1" aria-pressed="true">H1</button><button data-code="VS">VS</button><button data-code="PA3">PA3</button></div><div class="vtools"><button data-do="apart" aria-pressed="false">'+icons.Boxes+'Explode</button><button data-do="play" aria-label="Pause rotation">'+icons.Pause+'</button><button data-do="reset" aria-label="Reset model">'+icons.RotateCcw+'</button></div><span class="hint">Loading interactive model…</span><a class="fallback-link" href="#model">Explore the illustrated model guide →</a></div></section>'+
 accountNav('')+iqBanner()+'<a class="wbShow" href="#iq-workbench"><b>Explore the five SupportIQ phases</b><span>Illustrated steps for seven roles and three enquiries</span></a>'+
 (resume?'<a class="resume" href="#'+resume.id+'">'+icons.History+' Continue reading <b>'+txt(resume.title)+'</b>'+icons.ChevronRight+'</a>':'')+
 '<div class="home-title"><h2>Guides for your role</h2><span>Choose a role to see a suggested order</span></div><div id="path"></div>'+
 '<div class="home-title" id="topics"><h2>Browse all topics</h2><span>'+guides.length+' guides · '+Object.keys({...pins,...accountImages}).length+' screenshots</span></div>'+
 '<div class="topics">'+groups.map((s,g)=>'<section><h3>'+ico(g)+txt(s)+'</h3>'+list(g)+'</section>').join('')+'</div></div>'
 routePath()
 const el=$('.viewer'),ticket=seq
 import('./view.js').then(m=>{if(seq===ticket)clean=m.mount(el)}).catch(()=>el.classList.add('fallback'))
}
function shot(s){
 const [name,cap]=s.slice(1).split('|'),items=pins[name]||[],i=figs.length,[w,h]=accountImages[name]||iqSize[name]||[1440,980]
 figs.push({name,cap})
 return '<figure'+(accountImages[name]?' class="accountFig" style="--shot:'+w+'px"':iqSize[name]?' class="iqFig" style="--shot:'+w+'px"':'')+'><button class="shot" data-fig="'+i+'" aria-label="Enlarge screenshot. '+txt(cap)+'"><img src="media/'+name+'.jpg" width="'+w+'" height="'+h+'" loading="lazy" alt="'+txt(cap)+'">'+items.map(([x,y],j)=>'<i style="left:'+x+'%;top:'+y+'%">'+(j+1)+'</i>').join('')+'<span>'+icons.Expand+'</span></button><figcaption>'+txt(cap)+(items.length?'<div class="legend">'+items.map((p,j)=>'<span><i>'+(j+1)+'</i>'+txt(p[2])+'</span>').join('')+'</div>':'')+'</figcaption></figure>'
}
function diagram(id){
 const ring=(cx,cy,r,fill,stroke)=>'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>'
 const label=(x,y,str,col='#163653',size=16)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" font-weight="650" fill="'+col+'">'+str+'</text>'
 const box=(x,y,w,h,col)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="8" fill="'+col+'"/>'
 const path=(d,col='#0f5e91',w=2)=>'<path d="'+d+'" stroke="'+col+'" stroke-width="'+w+'" fill="none"/>'
 let art='',caption=''
 if(id==='model'){
  art=ring(166,143,115,'#ffd2a7','#e67d20')+ring(166,143,76,'#93aabd','#204567')+ring(166,143,60,'white','#204567')+path('M91 143H241 M102 137L91 143L102 149 M230 137L241 143L230 149')+label(166,128,'114.3 mm')+path('M166 28V67 M160 35L166 28L172 35 M160 60L166 67L172 60','#9f4005')+path('M176 47H315L335 65','#bd510c')+path('M225 106H318L335 127')+path('M167 258H315L335 207','#00735d')+label(466,69,'Insulation per side','#9f4005')+label(466,92,'30 mm','#9f4005',19)+label(466,131,'Pipe outside diameter')+label(466,154,'114.3 mm','#163653',19)+label(466,207,'Overall diameter','#00735d')+label(466,234,'114.3 + 2 × 30 = 174.3 mm','#00735d',18)
  caption='A cross-section through an insulated pipe. This example adds 30 mm on each side. The nominal size and bare pipe OD stay the same.'
 }
 if(id==='views'){
  for(let i=0;i<3;i++){
   const x=i*210+20
   art+=box(x,23,189,230,'#e5eef6')+label(x+94,53,['Elevation','Side','Plan'][i])
   if(i<2){const w=i===0?120:74;art+=box(x+94-w/2,82,w,13,'#143e62')+path('M'+(x+94)+' 95v60','#113953',7)+box(x+73,104,42,37,'#ed7823')}
   if(i===0)art+=ring(x+94,177,28,'#8aaac0','#143e62')+ring(x+94,177,21,'white','#143e62')
   if(i===1)art+=box(x+27,152,135,51,'#8aaac0')+box(x+85,148,18,58,'#164465')
   if(i===2)art+=box(x+69,77,51,129,'#8aaac0')+box(x+25,134,139,16,'#164465')+box(x+73,120,42,42,'#ed7823')
   art+=label(x+94,237,['X and Y','Z and Y','X and Z'][i],'#245474',14)
  }
  caption='One simplified hanger from the front, side and top. The pipe looks circular only when you look along its length.'
 }
 if(id==='approve'){
  art=box(20,32,185,68,'#183f65')+label(112,60,'Designer','#fff')+label(112,82,'Submits request','#cfe8ff',14)+box(240,32,162,68,'#183f65')+label(321,60,'Manager','#fff')+label(321,82,'Reviews fields','#cfe8ff',14)+box(438,32,182,68,'#076751')+label(529,60,'Approved','#fff')+label(529,82,'Catalogue updated','#c8fff1',14)+path('M205 66H235L227 60 M235 66L227 72 M402 66H433L425 60 M433 66L425 72','#1e5578',3)+box(169,148,312,60,'#ffdebe')+label(325,174,'Returned with comments','#863803')+label(325,194,'Existing listing stays unchanged','#863803',14)+path('M321 100V142L315 133 M321 142L327 133 M169 178H112V106L105 116 M112 106L119 116','#b34b05',3)
  caption='If a reviewer returns a change, the designer corrects it and submits again. Only approval updates the public listing.'
 }
 return art?'<figure class="diagram"><svg viewBox="0 0 640 '+(id==='approve'?230:280)+'" role="img" aria-label="'+txt(caption)+'">'+art+'</svg><figcaption>'+txt(caption)+'</figcaption></figure>':''
}
function body(d){
 let idx=0
 return d.sections.map(({title,lines},k)=>{
  let out='<section id="s'+k+'"><h2>'+txt(title)+' <a href="#'+d.id+'/s'+k+'" aria-label="Link to this section">#</a></h2>'
  if((d.id==='approve'&&k===2)||(d.id==='model'&&k===1)||(d.id==='views'&&k===0))out+=diagram(d.id)
  for(let i=0;i<lines.length;i++){
   let s=lines[i],kind=s[0]
   if(/^\d+\. /.test(s)){
    out+='<ol style="counter-reset:steps '+(parseInt(s,10)-1)+'">'
    do{let v=lines[i].replace(/^\d+\. /,'');out+='<li><div>'+fmt(v)+'</div><input type="checkbox" data-step="'+(idx++)+'" aria-label="Mark step complete" title="Mark step complete"></li>'}while(/^\d+\. /.test(lines[i+1])&&++i)
    out+='</ol>'
   }else if(kind==='|'){
    out+='<div class="table" tabindex="0"><table><thead><tr>'+s.slice(1).split('|').map(x=>'<th>'+fmt(x)+'</th>').join('')+'</tr></thead><tbody>'
    while(lines[i+1]?.startsWith('|'))out+='<tr>'+lines[++i].slice(1).split('|').map(x=>'<td>'+fmt(x)+'</td>').join('')+'</tr>'
    out+='</tbody></table></div>'
   }else if(kind==='!')out+=shot(s)
   else if(kind==='@')out+='<div class="flow">'+s.slice(1).split('|').map((x,j)=>'<span><b>0'+(j+1)+'</b>'+txt(x)+'</span>').join('')+'</div>'
   else if(kind==='~'||kind==='>')out+='<div class="note '+(kind==='~'?'warn':'')+'">'+(kind==='~'?icons.CircleAlert:icons.BookMarked)+'<div>'+fmt(s.slice(1))+'</div></div>'
   else out+='<p>'+fmt(s)+'</p>'
  }
  return out+'</section>'
 }).join('')
}
function checklistKey(){return active==='account'?'account-email-1':active}
function progress(){
 const all=[...document.querySelectorAll('[data-step]')],done=all.filter(x=>x.checked).map(x=>x.dataset.step)
 if(!all.length)return
 save(checklistKey(),done);$('#done').innerText=done.length+' of '+all.length+' steps';$('#donebar').value=done.length;$('#donebar').max=all.length
 $('#clear').disabled=!done.length
}
function article(d){
 save('recent',d.id)
 const isIQ=d.g===12
 const b=body(d),steps=(b.match(/data-step=/g)||[]).length
 const prev=guides[d.n-1],next=guides[d.n+1]
 main.innerHTML='<div class="layout wrap'+(isIQ?' isIQ':'')+'"><nav class="side" aria-label="Topics">'+tree()+'</nav><article><div class="crumb"><a href="#home">Guides</a>'+icons.ChevronRight+txt(groups[d.g])+'</div><h1>'+txt(d.title)+'</h1><p class="intro">'+txt(d.intro)+'</p><div class="buttons">'+(isIQ?'<a href="#supportiq/s0">Sign-in steps</a>':'<a href="'+ext(d.route)+'"'+external+'>Open in PHS ↗</a>')+'<button data-act="print">'+icons.Printer+' Print guide</button><button data-act="copy">'+icons.Copy+' Copy link</button></div>'+
 '<div class="mobile-contents"><details><summary>In this guide '+icons.ChevronDown+'</summary>'+d.sections.map((s,i)=>'<a href="#'+d.id+'/s'+i+'">'+txt(s.title)+'</a>').join('')+(steps?'<button data-act="clear">Reset steps on this device</button>':'')+'</details></div>'+
 accountNav(d.id)+(isIQ?(d.id==='supportiq'?phaseNav(d.id)+iqStart():iqNav(d.id)+phaseNav(d.id)):'')+b+'<div class="ends">'+[[prev,'← Previous'],[next,'Next →']].map(([item,label])=>item?'<a href="#'+item.id+'"><small>'+label+'</small>'+txt(item.title)+'</a>':'<a href="#home">Guide home</a>').join('')+'</div></article>'+
 '<aside><b>In this guide</b>'+d.sections.map((s,i)=>'<a href="#'+d.id+'/s'+i+'">'+txt(s.title)+'</a>').join('')+(steps?'<div class="checklist"><b id="done"></b><progress id="donebar"></progress><small>Checklist on this device</small><button id="clear" data-act="clear">Reset steps</button></div>':'')+'<a class="back" href="#'+d.id+'">Back to top ↑</a></aside></div>'
 const marked=read(checklistKey(),[])
 document.querySelectorAll('[data-step]').forEach(el=>el.checked=marked.includes(el.dataset.step))
 progress()
 anchors=[...document.querySelectorAll('article section')]
 const n=$('.side'),selected=$('.side [aria-current]');if(selected&&selected.getBoundingClientRect().bottom>innerHeight-60)n.scrollTop=Math.max(0,selected.getBoundingClientRect().top-n.getBoundingClientRect().top-210)
}
function scrollSpy(){
 const denom=document.documentElement.scrollHeight-innerHeight
 $('#progress').style.width=(active&&denom>0?Math.min(100,100*scrollY/denom):0)+'%'
 if(!anchors.length)return
 let index=0;anchors.forEach((s,i)=>{if(s.getBoundingClientRect().top<155)index=i})
 document.querySelectorAll('aside>a:not(.back)').forEach((a,i)=>a.classList.toggle('on',i===index))
}
function render(){
 const [id,s]=location.hash.slice(1).split('/'),d=Object.hasOwn(by,id)?by[id]:null
 for(const el of [light,nav,search])if(el.open)el.close()
 if(!lastKey||active!==d?.id||(!d&&!$('.hero'))){
  if(clean){clean();clean=null}seq++;active=d?.id;figs=[];anchors=[]
  document.title=(d?d.title+' · ':'')+'PHS User Guides'
  if(d)article(d);else home()
 }
 lastKey=id||'home'
 const target=id==='topics'?$('#topics'):d&&/^s\d+$/.test(s)?document.getElementById(s):null
 main.focus({preventScroll:true});if(target)target.scrollIntoView();else window.scrollTo(0,0)
 scrollSpy()
}
function results(){
 const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
 const terms=norm(query.value).split(/ +/).filter(Boolean)
 let res=[]
 if(terms.length){
  for(const d of guides){
   const title=norm(d.title+' '+({registration:'account registration signup sign up',verification:'email verification OTP resend confirm', 'password-reset':'forgot password reset backup recovery code'}[d.id]||'')),group=norm(groups[d.g])
   const arr=d.sections.map((s,i)=>{
    const h=norm(s.title),t=norm(s.lines.join(' ')),score=terms.map(q=>title.includes(q)?10:h.includes(q)?7:t.includes(q)?4:group.includes(q)?2:0)
    return {d,i,rank:score.every(Boolean)?score.reduce((a,b)=>a+b,0):0}
   }).sort((a,b)=>b.rank-a.rank)
   if(arr[0].rank)res.push(arr[0])
  }
  res.sort((a,b)=>b.rank-a.rank)
 }else res=['account','registration','verification','password-reset','supportiq','start','select','draw','cad','bom','edit','approve','demo'].map(id=>({d:by[id]}))
 $('#count').textContent=terms.length?res.length+' matching guides':'Popular guides'
 $('#matches').innerHTML=res.map(({d,i})=>'<a href="#'+d.id+(i?'/s'+i:'')+'">'+ico(d.g)+'<span><strong>'+txt(d.title)+'</strong><small>'+txt(i==null?groups[d.g]:d.sections[i].title)+'</small></span>'+icons.ChevronRight+'</a>').join('')||'<p>Try a part code, “grade”, “project” or “Excel”.</p>'
 $('#matches').scrollTop=0
}
function showSearch(){if(nav.open)nav.close();if(light.open)light.close();query.value='';results();search.showModal();query.focus()}
$('#find').innerHTML=icons.Search+'<span>Search the guides…</span><kbd>Ctrl K</kbd>'
$('#menu').innerHTML=icons.Menu;$('#lens').innerHTML=icons.Search
$('#find').onclick=showSearch
$('#menu').onclick=()=>{nav.innerHTML='<div class="row"><b>Browse guides</b>'+closeBtns('nav')+'</div>'+tree();nav.showModal()}
query.oninput=results
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();showSearch()}
 if(search.open){
  let items=[...document.querySelectorAll('#matches a')],i=items.indexOf(document.activeElement)
  if(e.key==='Enter'&&e.target===query){e.preventDefault();items[0]?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(items[i+(e.key==='ArrowDown'?1:-1)]||query).focus()}
 }
})
document.addEventListener('change',e=>{if(e.target.matches('[data-step]'))progress()})
let scale=1
function resize(n){scale=Math.min(4,Math.max(1,n));$('#zoom img').style.width=scale*100+'%';$('#tools output').textContent=Math.round(scale*100)+'%'}
function enlarge(i){
 const {name,cap}=figs[i]
 $('#tools').innerHTML='<span>'+txt(cap)+'</span><button aria-label="Zoom out" data-act="out">'+icons.ZoomOut+'</button><output></output><button aria-label="Zoom in" data-act="in">'+icons.ZoomIn+'</button>'+closeBtns('light')
 $('#zoom').innerHTML='<img src="media/'+name+'.jpg" alt="'+txt(cap)+'">'
 light.showModal();resize(1);$('#zoom').scrollTo(0,0)
}
document.addEventListener('click',async e=>{
 const link=e.target.closest('a')
 if(link&&link.getAttribute('href').startsWith('#')){
  if(link.classList.contains('skip')){e.preventDefault();main.focus();return}
  if(link.hash===location.hash){e.preventDefault();render()}
 }
 if(e.target.tagName==='DIALOG'&&e.clientX>=0){
  const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
 }
 const b=e.target.closest('button');if(!b)return
 const {role:r,act,close,fig}=b.dataset
 if(close)document.getElementById(close).close()
 if(fig!==undefined)enlarge(+fig)
 if(r!==undefined){role=+r;routePath();$('[data-role="'+r+'"]').focus({preventScroll:true})}
 if(act==='print'){const images=[...main.querySelectorAll('article img')];await Promise.all(images.map(im=>{im.loading='eager';return im.decode().catch(()=>{})}));window.print()}
 if(act==='in'||act==='out')resize(scale+(act==='in'?.5:-.5))
 if(act==='copy'){
  try{await navigator.clipboard.writeText(location.href);b.innerHTML=icons.Check+' Copied';setTimeout(()=>b.innerHTML=icons.Copy+' Copy link',1800)}catch{b.textContent='Copy the address bar link'}
 }
 if(act==='clear'){document.querySelectorAll('[data-step]').forEach(el=>el.checked=false);progress()}
})
addEventListener('scroll',scrollSpy,{passive:true});addEventListener('hashchange',render)
history.scrollRestoration='manual';render()
