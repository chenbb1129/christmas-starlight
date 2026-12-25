"use strict";
const finger=new Map(),video=document.querySelector("video");
let pin=0,tap=false,start,old,stream,detector,active=false,pending=false,token=0,timer;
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
// Compressed assets are independent of the camera. Retain verified pieces for retry.
const packs={"hand": [7819105, [786432, 786432, 786432, 786432, 786432, 786432, 786432, 322273]], "simd": [9574032, [786432, 786432, 786432, 540393]], "basic": [9448638, [786432, 786432, 786432, 537059]]};
const pieces=new Map();
const panel=byId('tracking'),meter=document.createElement('progress');
meter.max=100;meter.hidden=true;meter.setAttribute('aria-label','Gesture download');
panel.appendChild(meter);
const overlay=document.createElement('canvas');
overlay.id='landmarks';overlay.setAttribute('aria-hidden','true');panel.appendChild(overlay);
const pen=overlay.getContext('2d');
const preview=()=>{
 if(!video.videoWidth)return;
 const width=video.clientWidth;
 const h=Math.round(Math.min(width*1.32,width*video.videoHeight/video.videoWidth));
 video.style.height=h+'px';
 overlay.width=width*2;overlay.height=h*2;
 overlay.style.width=width+'px';overlay.style.height=h+'px';
};
video.addEventListener('resize',preview);
window.addEventListener('resize',preview);
function markHand(hand){
 const w=overlay.width,h=overlay.height;
 pen.clearRect(0,0,w,h);
 if(!hand)return;
 const s=Math.min(w/video.videoWidth,h/video.videoHeight),sw=s*video.videoWidth,sh=s*video.videoHeight;
 pen.fillStyle='#ffdf7e';pen.strokeStyle='#1e1509';pen.lineWidth=1.8;
 for(const i of [0,4,8,12,16,20]){
  pen.beginPath();pen.arc(w/2+(.5-hand[i].x)*sw,h/2+(hand[i].y-.5)*sh,i===8?5.3:4.1,0,Math.PI*2);
  pen.fill();pen.stroke();
 }
}
function phase(label,value){
 statusLabel.textContent=label;
 meter.hidden=value===undefined;
 if(!meter.hidden)meter.value=value;
}
let loadJob;
async function readPart(path,expected,signal){
 const saved=pieces.get(path);
 if(saved)return saved;
 let last;
 for(let retry=0;retry<3;retry++){
  if(signal.aborted)throw Error('cancelled');
  const req=new AbortController();
  const cancel=()=>req.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,12500);
  try{
   const response=await fetch(path,{cache:retry?'reload':'force-cache',signal:req.signal});
   if(!response.ok)throw Error('rejected');
   const buf=await response.arrayBuffer();
   if(buf.byteLength!==expected)throw Error('incomplete');
   pieces.set(path,buf);
   return buf;
  }catch(error){last=error}
  finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
 }
 throw last;
}
async function prepareFiles(files,signal,show){
 const wasm=files.wasmBinaryPath.includes('nosimd')?'basic':'simd';
 const keys=['hand',wasm],groups=[[],[]],queue=[];
 let done=0,total=0;
 for(let i=0;i<keys.length;i++){
  const key=keys[i];
  const parts=packs[key][1];
  parts.forEach((size,j)=>{
   queue.push({part:'motion-v1/'+key+'-'+j+'.bin',size,i,j});total+=size;
  });
 }
 async function download(){
  while(queue.length&&!signal.aborted){
   const {part,size,i,j}=queue.shift();
   groups[i][j]=await readPart(part,size,signal);
   done+=size;
   show(Math.round(done/total*95));
  }
 }
 await Promise.all([download(),download(),download()]);
 if(signal.aborted)throw Error('cancelled');
 async function unpack(group,i){
  const src=new Blob(group).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(src).arrayBuffer();
  if(buffer.byteLength!==packs[keys[i]][0])throw Error('bad payload');
  return buffer;
 }
 const [model,runtime]=await Promise.all(groups.map(unpack));
 return {model:new Uint8Array(model),binary:URL.createObjectURL(new Blob([runtime],{type:'application/wasm'}))};
}
async function loadModel(id,controller){
 const signal=controller.signal;
 const show=v=>{if(!signal.aborted&&id===token)phase('Loading '+v+'%',v)};
 const {FilesetResolver,HandLandmarker}=await import('./vision_bundle.js');
 const files=await FilesetResolver.forVisionTasks(new URL('wasm',location.href).href);
 if(signal.aborted)throw Error('cancelled');
 let assets;
 if(typeof DecompressionStream==='function'&&typeof Blob.prototype.stream==='function'){
  try{assets=await prepareFiles(files,signal,show)}
  catch(err){
   if(signal.aborted)throw err;
   // The original files also support older browsers and missing compressed resources.
   if(id===token)phase('Retrying');
  }
 }
 async function create(packed){
  if(signal.aborted)throw Error('cancelled');
  const options=packed?{modelAssetBuffer:packed.model}:{modelAssetPath:new URL('hand.task',location.href).href};
  const paths=packed?{...files,wasmBinaryPath:packed.binary}:files;
  if(id===token)phase(packed?'Starting':'Loading',packed?98:undefined);
  return HandLandmarker.createFromOptions(paths,{
   baseOptions:{...options,delegate:"CPU"},runningMode:"VIDEO",numHands:1,
   minHandDetectionConfidence:.45,minHandPresenceConfidence:.46,minTrackingConfidence:.45
  });
 }
 let engine;
 try{
  try{engine=await create(assets)}
  catch(error){if(signal.aborted||!assets)throw error;engine=await create(null)}
 }finally{if(assets)URL.revokeObjectURL(assets.binary)}
 if(signal.aborted||token!==id){engine.close();throw Error('cancelled')}
 pieces.clear();
 return engine;
}
function prepare(id){
 if(detector)return Promise.resolve(detector);
 const controller=loadJob=new AbortController();
 let timer;
 const limit=new Promise((_,reject)=>{
  const end=()=>reject(Error('timeout'));
  controller.signal.addEventListener('abort',end,{once:true});
  timer=setTimeout(()=>controller.abort(),60000);
 });
 return Promise.race([loadModel(id,controller),limit]).finally(()=>{
  clearTimeout(timer);
  if(loadJob===controller)loadJob=null;
 });
}
// Aspect-correct distances and a short rolling vote tolerate missed frames.
function classify(p){
 const aspect=video.videoWidth/video.videoHeight||1;
 const d=(i,j)=>Math.hypot((p[i].x-p[j].x)*aspect,p[i].y-p[j].y);
 const width=d(5,17);
 if(width<.025)return '';
 const fingers=[8,12,16,20].map(i=>{
  const a=i-3,b=i-2;
  const length=d(a,b)+d(b,i-1)+d(i-1,i);
  const straight=d(i,a)/Math.max(length,.001);
  const reach=d(i,0)/Math.max(.001,d(b,0));
  if(straight>.81&&reach>1.125&&d(i,a)>.39*width)return 1;
  if(straight<.72||reach<1.075)return -1;
  return 0;
 });
 const [index,middle,ring,pinky]=fingers;
 const raised=fingers.filter(x=>x===1).length;
 const curled=fingers.filter(x=>x===-1).length;
 if(raised>=3&&ring+pinky>=0)return 'galaxy';
 if(raised===0&&curled>=3)return 'tree';
 if(index===1&&middle===1&&ring<=0&&pinky<=0&&d(8,12)>.26*width)return 'heart';
 if(index===1&&middle===-1&&ring<=0&&pinky<=0)return 'turn';
 return '';
}
let candidate='',lastDetect=0,lastFrame=-1,raf=0,lastSeen=0,votes=[],lastChange=0;
const labels={galaxy:'Stars',tree:'Tree',turn:'Rotate',heart:'Heart'};
function observe(hand,now){
 markHand(hand);
 const key=hand?classify(hand):'';
 if(hand)lastSeen=now;
 votes.push({key,at:now});
 votes=votes.filter(v=>now-v.at<=480).slice(-5);
 if(now-lastSeen>280){old=undefined;candidate='';votes.length=0;phase('Show hand');return}
 if(!key){
  if(hand&&now-lastChange>320)phase('Hold still');
  return;
 }
 const same=votes.filter(v=>v.key===key);
 if(same.length<2||now-same[0].at<95||same.length*2<votes.length)return;
 if(candidate!==key)old=undefined;
 candidate=key;lastChange=now;phase(labels[key]);
 if(key==='turn'){
  const x=1-hand[8].x;
  if(mode==='heart')shape('tree');
  if(old===undefined)old=x;
  const dx=x-old;
  if(Math.abs(dx)>.006){
   rotate(clamp(dx*5.8,-.5,.5));
   old=x;
  }else hold=now+450;
 }else if(mode!==key)shape(key);
}
function track(now){
 if(!active)return;
 if(shade.hidden&&video.readyState>=2&&video.videoWidth&&now-lastDetect>=72&&lastFrame!==video.currentTime){
  lastFrame=video.currentTime;lastDetect=now;
  try{observe(detector.detectForVideo(video,now).landmarks[0],now)}
  catch{stop();detector?.close();detector=null;toast('Tap Gestures to try again.');return}
 }
 raf=requestAnimationFrame(track);
}
function stop(){
 ++token;pending=active=false;
 loadJob?.abort();markHand(null);votes=[];candidate='';old=undefined;
 cancelAnimationFrame(raf);
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;video.srcObject=null;
 byId("tracking").hidden=true;
 cam.setAttribute("aria-pressed","false");cam.querySelector('span').textContent="Gestures";
 updateHint();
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
  byId("tracking").hidden=false;phase('Starting');
  video.muted=true;video.playsInline=true;video.srcObject=s;
  await video.play();
  if(token!==id)return;
  preview();step='model';phase('Loading',0);
  const model=await prepare(id);
  if(token!==id)return;
  detector=model;active=true;pending=false;lastSeen=0;
  lastFrame=-1;candidate='';old=undefined;
  cam.setAttribute("aria-pressed","true");cam.querySelector('span').textContent='Stop';
  phase('Show hand');updateHint();raf=requestAnimationFrame(track);
 }catch(e){
  if(token!==id)return;
  stop();
  toast(step==='model'?'Tap Gestures to retry the download.':e.name==='NotAllowedError'?'Allow camera access and try again.':'Camera unavailable. Try Safari or use touch.');
 }
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||stream))stop()});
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
