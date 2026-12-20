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
module.exports=face;
