import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {homedir} from 'node:os';
import {readFileSync} from 'node:fs';
const cli="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
let next=0,live=false,cache=[],sampled=0;
export function readLimits(){
 return new Promise(resolve=>{
 const child=spawn(cli,['app-server'],{cwd:homedir(),stdio:['pipe','pipe','ignore']});
 let done=false;
 const timer=setTimeout(()=>finish([]),12000);
 function finish(result){
  if(done)return;done=true;clearTimeout(timer);child.stdin.end();child.kill();
  setTimeout(()=>{if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL')},1000).unref();
  resolve(result);
 }
 child.on('error',()=>finish([]));child.on('close',()=>finish([]));child.stdin.on('error',()=>finish([]));
 const send=(method,params,id)=>child.stdin.write(JSON.stringify({method,params,id})+'\n');
 createInterface({input:child.stdout}).on('line',line=>{
 if(done||line.length>1048576)return;
 try{
 const msg=JSON.parse(line);
 if(msg.id===1){send('initialized',{});send('account/rateLimits/read',{},2)}
 if(msg.id!==2)return;
 const r=msg.result?.rateLimitsByLimitId?.codex;
 finish([r?.primary,r?.secondary].filter(x=>Number.isFinite(x?.usedPercent)&&x.usedPercent>=0&&x.usedPercent<=100&&Number.isFinite(x.resetsAt)).map(x=>[x.windowDurationMins,Math.round(100-x.usedPercent),x.resetsAt*1000]));
 }catch{finish([])}
 });
 send('initialize',{clientInfo:{name:'buddy_quota',version:'1'},capabilities:{experimentalApi:true}},1);
 });
}
export function quota(){
 try{if(readFileSync(homedir()+'/Library/Application Support/io.github.jamesgzm.miband-agent-buddy/codex-quota.flag','utf8')==='0'){cache=[];next=0;return 'QOFF'}}catch(e){if(e.code!=='ENOENT')return 'QOFF'}
 const now=Date.now();
 if(!live&&now>=next){
 live=true;readLimits().then(rows=>{
 live=false;const at=Date.now();
 if(rows.length){cache=rows;sampled=at}
 next=Math.min(at+(rows.length?300000:60000),...rows.map(x=>x[2]).filter(x=>x>at));
 },()=>{live=false;next=Date.now()+60000});
 }
 if(now-sampled>600000)return 'Q';
 return 'Q2|'+[300,10080].map(m=>{
 const x=cache.find(row=>row[0]===m&&row[2]>now);
 if(!x)return '';
 return x[1]+':'+Math.ceil((x[2]-now)/60000);
 }).join('|');
}
