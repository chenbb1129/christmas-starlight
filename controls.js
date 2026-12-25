"use strict";
const finger=new Map(),video=document.querySelector("video");
let pin=0,tap=false,start,old,stream,detector,loading,active=false,pending=false,token=0,timer;
const statusLabel=byId("state"),cam=byId("camera"),shade=byId("shade");
const distance=()=>{const [a,b]=finger.values();return Math.hypot(a.x-b.x,a.y-b.y)};
function updateHint(){
 byId("hint").textContent=mode==='tree'?'Tap to scatter':'Tap to gather';
}
updateHint();
sky.onpointerdown=e=>{
 if(e.button!==0)return;
 sky.setPointerCapture(e.pointerId);
 const p={x:e.clientX,y:e.clientY,t:e.timeStamp};
 finger.set(e.pointerId,p);spin=0;
 tap=finger.size===1;
 if(tap)start=p;
 if(finger.size===2)pin=distance()/scale;
};
sky.onpointermove=e=>{
 if(!finger.has(e.pointerId))return;
 const p=finger.get(e.pointerId);
 const now={x:e.clientX,y:e.clientY,t:e.timeStamp};
 finger.set(e.pointerId,now);
 if(finger.size===2&&pin>0){zoom(distance()/pin);return}
 if(Math.hypot(now.x-start.x,now.y-start.y)>6)tap=false;
 if(!tap&&finger.size===1){
  const d=(now.x-p.x)*.012;
  rotate(d);spin=clamp(d*650/Math.max(10,now.t-p.t),-3.3,3.3);
 }
};
sky.onpointerup=e=>{
 if(tap&&finger.has(e.pointerId)&&e.timeStamp-start.t<600)shape(mode==='tree'?'galaxy':'tree');
 finger.delete(e.pointerId);tap=false;
};
sky.onpointercancel=sky.onlostpointercapture=e=>{finger.delete(e.pointerId);tap=false};
sky.addEventListener("wheel",e=>{e.preventDefault();zoom(scale*Math.exp(-e.deltaY*.0014))},{passive:false});
byId("heart").onclick=()=>shape(mode==="heart"?"tree":"heart");
byId("reset").onclick=reset;
byId("help").onclick=()=>{shade.hidden=false;scene.inert=true;byId("ok").focus()};
byId("close").onclick=byId("ok").onclick=()=>{shade.hidden=true;scene.inert=false;byId("help").focus()};
shade.onclick=e=>{if(e.target===shade)byId("ok").click()};
document.onkeydown=e=>{
 if(!shade.hidden){if(e.key==="Escape")byId("ok").click();return}
 if(e.key==="ArrowRight")rotate(.3);
 if(e.key==="ArrowLeft")rotate(-.3);
 if(e.key==="Escape")reset();
 if(e.key===" "&&e.target===document.body)shape(mode==="tree"?"galaxy":"tree");
};
function toast(msg){
 const el=byId('toast');clearTimeout(timer);el.textContent=msg;el.hidden=false;
 timer=setTimeout(()=>el.hidden=true,5200);
}
function classify(p){
 const d=(i,j)=>Math.hypot(p[i].x-p[j].x,p[i].y-p[j].y);
 const open=[8,12,16,20].map(i=>d(i,0)>1.19*d(i-2,0)&&d(i,i-3)>.54*d(i-3,0));
 if(open.every(Boolean))return 'galaxy';
 if(open.every(v=>!v)&&[8,12,16,20].every(i=>d(i,0)<1.1*d(i-2,0)))return 'tree';
 if(open[0]&&open[1]&&!open[2]&&!open[3]&&d(8,12)>.32*d(5,17))return 'heart';
 if(open[0]&&!open[1]&&!open[2]&&!open[3])return 'turn';
 return '';
}
let candidate='',since=0,lastDetect=0,lastFrame=-1,raf=0;
function track(now){
 if(!active)return;
 if(shade.hidden&&video.readyState>=2&&now-lastDetect>=75&&lastFrame!==video.currentTime){
  lastFrame=video.currentTime;lastDetect=now;
  let hand;
  try{hand=detector.detectForVideo(video,now).landmarks[0]}
  catch{stop();toast('Try Gestures again or use touch.');return}
  const key=hand?classify(hand):'';
  if(key!==candidate){candidate=key;since=now;old=undefined}
  if(!key)statusLabel.textContent=hand?'Hold still':'Wave';
  else if(now-since>145){
   statusLabel.textContent=({galaxy:'Stars',tree:'Tree',turn:'Rotate',heart:'Heart'})[key];
   if(key==='turn'){
    const x=1-hand[8].x;
    if(mode==='heart')shape('tree');
    if(old!==undefined){let dx=x-old;if(Math.abs(dx)>.004)rotate(clamp(dx*6,-.48,.48))}
    old=x;
   }else if(mode!==key)shape(key);
  }
 }
 raf=requestAnimationFrame(track);
}
function stop(){
 ++token;pending=active=false;cancelAnimationFrame(raf);
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;video.srcObject=null;
 byId("tracking").hidden=true;
 cam.setAttribute("aria-pressed","false");cam.querySelector('span').textContent="Gestures";
 updateHint();
}
async function loadModel(){
 const {FilesetResolver,HandLandmarker}=await import('./vision_bundle.js');
 const files=await FilesetResolver.forVisionTasks(new URL('wasm',location.href).href);
 return HandLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:new URL('hand.task',location.href).href,delegate:"CPU"},
  runningMode:"VIDEO",numHands:1,minHandDetectionConfidence:.52,minHandPresenceConfidence:.52,minTrackingConfidence:.5
 });
}
cam.onclick=async()=>{
 if(pending||active){stop();return}
 if(!navigator.mediaDevices?.getUserMedia){toast('Open in Safari or use touch.');return}
 const id=++token;
 pending=true;
 byId('toast').hidden=true;
 cam.querySelector('span').textContent='Cancel';
 let step='video';
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"user"},width:{ideal:480},height:{ideal:360},frameRate:{ideal:24}},audio:false});
  if(token!==id){s.getTracks().forEach(t=>t.stop());return}
  stream=s;
  s.getVideoTracks()[0].onended=()=>{if(id===token)stop()};
  byId("tracking").hidden=false;statusLabel.textContent='Starting';
  video.muted=true;video.playsInline=true;video.srcObject=s;
  await video.play();
  if(token!==id)return;
  step='model';statusLabel.textContent='Loading';
  if(!loading)loading=loadModel().catch(e=>{loading=null;throw e});
  detector=await loading;
  if(token!==id)return;
  active=true;pending=false;
  lastFrame=-1;candidate='';old=undefined;
  cam.setAttribute("aria-pressed","true");cam.querySelector('span').textContent='Stop';
  statusLabel.textContent='Wave';updateHint();raf=requestAnimationFrame(track);
 }catch(e){
  if(token!==id)return;
  stop();
  toast(step==='model'?'Check your connection or use touch.':e.name==='NotAllowedError'?'Allow camera access and try again.':'Camera unavailable. Try Safari or use touch.');
 }
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)stop()});
window.addEventListener('pagehide',stop);
let hideTimer;
function wakeUI(){
 document.body.classList.remove('idle');
 clearTimeout(hideTimer);
 hideTimer=setTimeout(()=>{
  if(!pending&&!active&&shade.hidden&&!finger.size)document.body.classList.add('idle');
  else wakeUI();
 },4400);
}
for(const name of ['pointermove','pointerdown','pointerup','keydown','wheel'])window.addEventListener(name,wakeUI,{passive:true});
wakeUI();
// Only start playback from a user action. An explicit pause always wins.
const music=byId('music'),song=byId('song');
let firstPlay=true;
function indicateMusic(){
 const playing=!song.paused;
 music.setAttribute('aria-pressed',String(playing));
 music.setAttribute('aria-label',playing?'Pause Christmas music':'Play Christmas music');
}
async function startMusic(){
 firstPlay=false;
 if(song.error)song.load();
 try{await song.play()}catch(err){
  if(err.name!=='AbortError')toast('Tap the music note to try again.');
  indicateMusic();
 }
}
song.addEventListener('play',indicateMusic);
song.addEventListener('pause',indicateMusic);
music.addEventListener('click',()=>{
 firstPlay=false;
 if(song.paused)startMusic();else song.pause();
});
function playOnInteraction(){
 if(firstPlay&&!document.body.classList.contains('wallpaper'))startMusic();
}
sky.addEventListener('pointerup',playOnInteraction);
byId('heart').addEventListener('click',playOnInteraction);
cam.addEventListener('click',playOnInteraction);
window.addEventListener('pagehide',()=>song.pause());
