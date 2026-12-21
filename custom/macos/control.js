(()=>{
if(location.protocol!=='tauri:'||location.hostname!=='localhost'||window.deskInstalled)return;
window.deskInstalled=true;
let enabled=INITIAL, busy=false;
function render(){
 const id='buddy-desk-hold';
 if(document.getElementById(id))return;
 const controls=[...document.querySelectorAll('input[type=checkbox],[role=switch],[role=checkbox],button[aria-checked]')];
 const label=/任务期间保持亮屏|任務期間保持亮屏|keep.*awake.*task|keep.*screen.*task/i;
 let input=document.getElementById('activity-keep-awake')||controls.find(c=>label.test(c.getAttribute('aria-label')||''));
 if(!input)input=controls.find(c=>label.test(c.closest('label')?.innerText||''));
 if(!input)return;
 let row=input;
 while(row.parentElement&&!row.innerText?.trim())row=row.parentElement;
 if(row.innerText.length>350||row===document.body)return;
 const copy=row.cloneNode(true);
 copy.id=id;
 const c=copy.querySelector('input[type=checkbox],[role=switch],[role=checkbox],button[aria-checked]');
 if(!c)return;
 const title='连接时保持亮屏';
 let n=0,w=document.createTreeWalker(copy,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){let el=w.currentNode;if(el.nodeValue.trim())el.nodeValue=[title,'连接并同步时，待机也保持亮屏。断开后约 15 秒解除常亮。关闭后沿用下方设置。'][n++]||'';}
 c.id=id+'-control';c.removeAttribute('name');c.removeAttribute('disabled');c.setAttribute('aria-label',title);
 for(let l of [copy,...copy.querySelectorAll('label')])if(l.tagName==='LABEL')l.htmlFor=c.id;
 function sync(){c.checked=enabled;c.setAttribute('aria-checked',String(enabled));if(c.hasAttribute('data-state'))c.dataset.state=enabled?'checked':'unchecked';}
 sync();
 copy.addEventListener('click',async e=>{
 e.stopPropagation();e.preventDefault();if(busy)return;busy=true;
 try{enabled=await window.webkit.messageHandlers.deskHold.postMessage(!enabled);}catch{}finally{busy=false;sync()}
 },true);
 row.before(copy);
}
new MutationObserver(render).observe(document.documentElement,{childList:true,subtree:true});render()
})();

(()=>{
if(location.protocol!=='tauri:'||location.hostname!=='localhost'||window.quotaInstalled)return;
window.quotaInstalled=true;
function toggle(id,title,description,handler,enabled){
let busy=false;
function render(){

 if(document.getElementById(id))return;
 const controls=[...document.querySelectorAll('input[type=checkbox],[role=switch],[role=checkbox],button[aria-checked]')];
 const label=/任务期间保持亮屏|任務期間保持亮屏|keep.*awake.*task|keep.*screen.*task/i;
 let input=document.getElementById('activity-keep-awake')||controls.find(c=>label.test(c.getAttribute('aria-label')||''));
 if(!input)input=controls.find(c=>label.test(c.closest('label')?.innerText||''));
 if(!input)return;
 let row=input;
 while(row.parentElement&&!row.innerText?.trim())row=row.parentElement;
 if(row.innerText.length>350||row===document.body)return;
 const copy=row.cloneNode(true);
 copy.id=id;
 const c=copy.querySelector('input[type=checkbox],[role=switch],[role=checkbox],button[aria-checked]');
 if(!c)return;

 let n=0,w=document.createTreeWalker(copy,NodeFilter.SHOW_TEXT);
 while(w.nextNode()){let el=w.currentNode;if(el.nodeValue.trim())el.nodeValue=[title,description][n++]||'';}
 c.id=id+'-control';c.removeAttribute('name');c.removeAttribute('disabled');c.setAttribute('aria-label',title);
 for(let l of [copy,...copy.querySelectorAll('label')])if(l.tagName==='LABEL')l.htmlFor=c.id;
 function sync(){c.checked=enabled;c.setAttribute('aria-checked',String(enabled));if(c.hasAttribute('data-state'))c.dataset.state=enabled?'checked':'unchecked';}
 sync();
 copy.addEventListener('click',async e=>{
 e.stopPropagation();e.preventDefault();if(busy)return;busy=true;
 try{c.setAttribute("aria-label",title);enabled=await window.webkit.messageHandlers[handler].postMessage(!enabled);}catch{if(handler==="globalHotkey")c.setAttribute("aria-label",title+"（切换失败）");}finally{busy=false;sync()}
 },true);
 row.before(copy);
}
new MutationObserver(render).observe(document.documentElement,{childList:true,subtree:true});render()
}
toggle('buddy-quota-toggle','显示 Codex 额度','手环第三页显示 5 小时和每周剩余额度和重置倒计时，额度每 5 分钟刷新。','quotaDisplay',QUOTA_START);
toggle('buddy-global-hotkey','全局切页快捷键','按 ⌃⌥⌘B 循环切换角色、资源和额度。窗口关闭后仍可使用。','globalHotkey',HOTKEY_START);
})();

;(()=>{
if(window.buddyMirror||location.protocol!=='tauri:'||location.hostname!=='localhost')return;
window.buddyMirror=true;
// Horizontal pixel art, rotated into the band's native 192 x 490 viewport.
var empty=[];
function face(mode,t){
 var ask=mode==='attention',run=mode==='thinking'||mode==='working',off=mode==='offline'||mode==='error';
 var shapes=[];
 function box(x,y,w,h){
  shapes.push({id:'face'+shapes.length,left:192-y-h,top:x,width:h,height:w});
 }
 var color=ask?'#FF4055':run?'#FFBF28':off?'#758493':'#30DE99';
 var wave=(1-Math.cos(t*(ask?5:run?3:1.5)))/2;
 var lift=Math.round(wave*(ask?12:4));
 if(off){
  box(146,90,62,12);box(282,90,62,12);
 }else if(ask){
  for(var a=0;a<2;a++){
   var x=167+128*a;
   box(x,52-lift,28,69);box(x+4,121-lift,20,5);box(x+2,140-lift,24,20);
  }
 }else{
  var shift=run?Math.round(27*Math.sin(t*3.1)):0;
  var h=run?47:Math.round(48-40*Math.max(0,1-Math.abs(t%4-3.5)/0.19));
  for(var i=0;i<2;i++){
   var cx=181+i*128+shift,cy=80-lift;
   box(cx-15,cy-Math.floor(h/2),30,h);
   if(h>16)box(cx-20,cy-Math.floor(h/2)+6,40,h-12);
  }
  if(run){
   for(var j=0;j<3;j++)box(211+j*27,132-Math.round(10*Math.sin(t*6-j*1.1)),14,14);
  }else{
   box(219,135-lift,52,10);box(207,125-lift,12,12);box(271,125-lift,12,12);
  }
 }
 var rgb=ask?'255,55,75':run?'255,183,20':off?'110,126,144':'31,222,139';
 return {glyphs:shapes,glyphColor:color,border:{base:empty,bodies:empty,tips:empty,breathColor:'rgba('+rgb+','+(off?'0.45':(0.56+0.44*wave).toFixed(2))+')'}};
}
const get=s=>document.querySelector(s);
let local=0,requestedAt=0,painted='',last=0;
function setup(){
 const box=get('.hero-bottom .segments'),screen=get('.screen');
 if(!box||!screen)return;
 if(!box.querySelector('[data-mirror]')){
  const b=document.createElement('button');b.type='button';b.dataset.mirror='2';b.textContent='额度';box.appendChild(b);
  box.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn||btn.disabled)return;
    e.preventDefault();e.stopImmediatePropagation();
    local=Number(btn.dataset.view??btn.dataset.mirror);requestedAt=Date.now();
    window.webkit.messageHandlers.bandScreen.postMessage(local).catch(()=>{requestedAt=0});
    paint();
  },true);
 }
 if(!screen.querySelector('.live-band')){
  const v=document.createElement('canvas');v.className='live-band';v.width=980;v.height=384;v.setAttribute('aria-hidden','true');
  Object.assign(v.style,{position:'absolute',inset:'0',pointerEvents:'none'});screen.insertBefore(v,screen.querySelector('#band')?.nextSibling||null);
  painted='';
 }
 paint();
}
function paint(){
 const c=get('.live-band');if(!c)return;
 const d=window.deskData||{},online=Date.now()-d.at<10000;
 if(online&&(Date.now()-requestedAt>9500||local===d.page)){local=d.page??0;requestedAt=0}
 const buttons=document.querySelectorAll('.hero-bottom .segments button');
 buttons.forEach((b,i)=>{b.classList.toggle('active',local===i);b.setAttribute('aria-pressed',String(local===i));if(i===2)b.disabled=buttons[0].disabled});
 const original=get('#band'),native=local===0&&get('.theme-card.selected')?.dataset.themeChoice!=='chatgpt'&&!!get('.theme-card.selected');
 c.style.display=native?'none':'block';if(original)original.style.visibility=native?'visible':'hidden';
 if(native)return;
 const m=online?d.mode:'offline',t=((d.elapsed||0)+Math.max(0,Date.now()-(d.at||0)))/1000;
 const f=face(m,t),dot=get('#buddy-dot');
 if(dot)dot.style.setProperty('background',f.glyphColor,'important');
 const badge=get('#screen-badge');if(online&&d.awake&&d.hold&&d.desk&&badge&&badge.textContent!=='连接时保持亮屏')badge.textContent='连接时保持亮屏';
 const key=[local,d.at,online].join('/');
 if(local!==0&&key===painted)return;painted=key;
 const x=c.getContext('2d');x.setTransform(2,0,0,2,0,0);x.fillStyle='#000';x.fillRect(0,0,490,192);
 const text=(v,a,b,size,color,align='center')=>{x.textAlign=align;x.textBaseline='middle';x.font='500 '+size+'px -apple-system, sans-serif';x.fillStyle=color;x.fillText(v,a,b)};
 function pill(a,b,w,h,col){if(w<=0)return;x.beginPath();x.roundRect(a,b,w,h,h/2);x.fillStyle=col;x.fill()}
 if(local===0){
  x.beginPath();x.roundRect(8,8,474,176,88);x.lineWidth=8;x.strokeStyle=f.breathColor;x.stroke();x.fillStyle=f.glyphColor;
  for(const a of f.glyphs)x.fillRect(a.top,192-a.left-a.width,a.height,a.width);
 }else if(local===1){
  ['DISK','MEM','CPU'].forEach((name,i)=>{
   const v=online?d.metrics?.[i]:null,col=['#647FFF','#A192FF','#78EDFF'][i],a=139+i*106,r=88-i*13;
   x.beginPath();x.moveTo(245,96-r);x.lineTo(394,96-r);x.arc(394,96,r,-Math.PI/2,Math.PI/2);x.lineTo(96,96+r);x.arc(96,96,r,Math.PI/2,Math.PI*1.5);x.lineTo(245,96-r);
   x.lineWidth=7;x.lineCap='round';x.strokeStyle='#1C202B';x.stroke();
   if(v>0){const total=596+2*Math.PI*r;x.setLineDash([total*v/100,total]);x.strokeStyle=col;x.stroke();x.setLineDash([])}
   text(name,a,73,16,col);text(v==null||v<0?'—':Math.round(v)+'%',a,108,38,'#F0F4F0');
  });
 }else{
  const parts=(d.quota||'').split('|');
  for(let i=0;i<2;i++){
   const raw=parts[i+1]||'',ok=online&&/^\d{1,3}:\d{1,5}$/.test(raw);
   const [v,n]=raw.split(':').map(Number),days=Math.floor(n/1440),hours=Math.floor(n/60)%24,y=33+i*85;
   pill(67,y-8,250,16,'#23323E');
   if(ok)pill(67,y-8,Math.round(v*2.5),16,v<10?'#FF5364':v<20?'#FFAC49':i?'#AE96FF':'#4AE6CB');
   text(ok?v+'%':'--',423,y,36,'#FFF','right');
   text(ok?(days?days+'d  ':'')+(days||hours?hours+'h  ':'')+n%60+'m':!online?'Offline':d.quota==='QOFF'?'Off':'--',245,y+42,29,'#E1E9F0');
  }
 }
}
new MutationObserver(()=>{if(get('.screen')&&(!get('.live-band')||!get('[data-mirror]')))setup()}).observe(document.documentElement,{childList:true,subtree:true});
setup();setInterval(()=>{if(!document.hidden&&get('.live-band'))paint()},100);
})();
