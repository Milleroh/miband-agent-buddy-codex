import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const protocol = require('../../packages/buddy-shared/protocol/snapshot.js');
const ux = fs.readFileSync(new URL('../../apps/band/src/pages/index/index.ux', import.meta.url), 'utf8');
const {createPageController}=require('../../apps/band/src/controllers/page-controller.js');

function harness({keepScreen=true,render,drawingCapabilities,animatePet}={}) {
  const requests = [], sent = [], timers = new Set(), exits = [], delays = new Map(), keepTimers = new Set();
  let now = 1000;
  const channel = { getReadyState: ({ success }) => success({ status: 1 }), send: args => sent.push(args) };
  const deps = {
    render,drawingCapabilities,animatePet,
    storage:{get:args=>args.success(JSON.stringify({buddyTheme:'chatgpt',settingsRevision:0,keepScreen})),set:args=>args.success()},
    brightness: { setKeepScreenOn: args => requests.push(args) },
    interconnect: { instance: () => channel },
    keepScreen: {createKeepScreen:(api,clock,_schedule,_cancel,report)=>require('../../apps/band/src/common/keep-screen.js').createKeepScreen(api,clock,(fn)=>{keepTimers.add(fn);return fn;},fn=>keepTimers.delete(fn),report)},
    application: {terminate:()=>exits.push('exit')},
    schedule:(fn,delay)=>{const callback=()=>{if(!timers.delete(callback))return;fn();};timers.add(callback);delays.set(callback,delay);return callback;},
    cancel:fn=>timers.delete(fn),
    now: () => now,
    setInterval: fn => { timers.add(fn); return fn; },
    clearInterval: fn => timers.delete(fn)
  };
  const controller=createPageController(deps);
  const page = Object.assign({}, controller, controller.private);
  page.onInit();
  return { page, requests, sent, channel, timers, keepTimers, exits, delays, setTime: value => { now = value; } };
}

test('loop and display',()=>{
 const {page:p,channel,setTime,exits}=harness();p.onShow();
 channel.onmessage({data:JSON.stringify({v:1,type:'snapshot',session:'x',seq:1,text:'Q2|32:223|89:9995',value:0,cpu:42})});
 assert.equal(p.onBackPress(),true);assert.equal(p.pageIndex,2);assert.equal(p.shortPct,'32%');assert.equal(p.shortTime,'3h  43m');assert.equal(p.weekTime,'6d  22h  35m');
 p.navigate({direction:'right'});assert.equal(p.pageIndex,2);
 setTime(1500);p.navigate({direction:'left'});assert.equal(p.pageIndex,0);
 setTime(2000);p.togglePage();assert.equal(p.pageIndex,1);
 setTime(2500);p.togglePage();assert.equal(p.pageIndex,2);
 p.exitApp();assert.equal(exits.length,1);
});
test('three animated status faces',()=>{
 const {page:p,channel,setTime}=harness();p.onShow();let seq=0;
 for(const [mode,color] of [['idle','#30DE99'],['thinking','#FFBF28'],['working','#FFBF28'],['attention','#FF4055'],['complete','#30DE99']]){
  setTime(1000+seq*1000);
  channel.onmessage({data:JSON.stringify({v:1,type:'snapshot',mode,session:'x',seq:++seq,text:'',value:0,cpu:42})});
  p.tick();assert.equal(p.glyphColor,color);const ring=p.breathColor,pose=JSON.stringify([p.glyphStyle,p.glyphRects]);
  setTime(1500+(seq-1)*1000);p.tick();assert.notEqual(p.breathColor,ring);assert.notEqual(JSON.stringify([p.glyphStyle,p.glyphRects]),pose);
 }
});
test('Mac sleep releases display even during work and renews on wake',()=>{
 const {page,requests,channel,keepTimers}=harness();page.onShow();
 let seq=0;function send(text){channel.onmessage({data:JSON.stringify({v:1,type:'snapshot',session:'test',seq:++seq,text,value:0,cpu:1,mode:'working',activityHoldMs:15000,idleHoldMs:20000,wakeId:'wake-'+seq,wakeHoldMs:15000})});}
 send('Q');assert.equal(requests.at(-1).keepScreenOn,true);
 send('MAC_SLEEP');assert.equal(requests.at(-1).keepScreenOn,false);assert.equal(keepTimers.size,0);
 requests.at(-1).success();const count=requests.length;send('MAC_SLEEP');assert.equal(requests.length,count);
 page.onHide();page.onShow();assert.equal(requests.at(-1).keepScreenOn,false);
 send('Q');assert.equal(requests.at(-1).keepScreenOn,true);
});
test('desktop selection and swipe are both acknowledged with real page IDs',()=>{
 const {page:p,channel,sent,setTime}=harness();p.onShow();let seq=0;
 function send(page,wanted){
  channel.onmessage({data:JSON.stringify({v:1,type:'snapshot',session:'desk',seq:++seq,text:'Q2|32:223|89:9995',value:0,cpu:42,page})});
  assert.equal(p.pageIndex,wanted);assert.equal(sent.at(-1).data.page,wanted);sent.at(-1).success();
 }
 send(2,2);send(undefined,2);p.navigate({direction:'left'});send(undefined,0);send(1,1);setTime(2000);p.navigate({direction:'left'});send(undefined,2);send(0,0);
});
