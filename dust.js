// A small pool of glints, independent from the tree's particle budget.
(()=>{
 const canvas=byId('dust'),ctx=canvas.getContext('2d');
 const pool=[];let running=false,previous;
 function resize(){canvas.width=innerWidth;canvas.height=innerHeight}
 resize();addEventListener('resize',resize);
 function tick(t){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation='lighter';
  for(let i=pool.length-1;i>=0;i--){
   const p=pool[i],f=Math.max(0,(t-p.born)/p.life);
   if(f>=1){pool.splice(i,1);continue}
   let x=p.x+p.dx*f,y=p.y+p.dy*f+46*f*f,r=p.size*(1-f);
   ctx.globalAlpha=1-f;ctx.fillStyle='#ffce68';
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   if(p.size>1.75){ctx.fillStyle='#ffefba';ctx.fillRect(x-r*3,y-.35,r*6,.7);ctx.fillRect(x-.35,y-r*3,.7,r*6)}
  }
  if(pool.length)requestAnimationFrame(tick);else running=false;
 }
 sky.addEventListener('pointermove',e=>{
  if(reduced)return;
  const t=performance.now(),x=e.clientX,y=e.clientY;
  if(!previous||t-previous.t>90)previous={x,y,t};
  const n=Math.min(16,Math.ceil(Math.hypot(x-previous.x,y-previous.y)*.4));
  for(let i=0;i<n;i++){
   const k=i/n;pool.push({x:x+(previous.x-x)*k,y:y+(previous.y-y)*k,born:t,life:330+Math.random()*490,
    size:.4+Math.random()**2*2,dx:(Math.random()-.5)*60,dy:Math.random()*50-35});
  }
  previous={x,y,t};
  if(pool.length>270)pool.splice(0,pool.length-270);
  if(!running){running=true;requestAnimationFrame(tick)}
 });
})();
