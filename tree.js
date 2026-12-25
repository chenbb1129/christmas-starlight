"use strict";
const byId=id=>document.getElementById(id);
const sky=byId("sky"),star=byId("star"),scene=byId("scene");
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
let mode="tree",angle=0,scale=1,spin=0,hold=0;
const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
function shape(next){
  mode=next;
  byId('heart').setAttribute("aria-pressed",String(mode==="heart"));
  updateHint();
}
function rotate(d){angle+=d;hold=performance.now()+1600}
function zoom(q){scale=clamp(q,.62,1.85)}
function reset(){angle=0;scale=1;spin=0;shape("tree")}
(()=>{
const gl=sky.getContext('webgl2',{alpha:true,antialias:false})||sky.getContext('webgl',{alpha:true,antialias:false});
const tau=Math.PI*2,sin=Math.sin,cos=Math.cos;
let seed=1337;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const fuzz=()=>rand()+rand()+rand()-1.5;
const data=[];
function particle(x,y,z,type,size,b,tone=rand()){
 data.push(x,y,z,type,size,b,tone,rand());
}
function polar(r,a,y,...args){particle(r*cos(a),y,r*sin(a),...args)}
// Draw the tree with light. Each strand has a continuous spine and a halo of sparks.
const lines=[];
function ribbon(t,u){
 const a=t*tau*3.72+1.14+u*.18;
 const w=sin(a*1.54-1.03+t*4.)*.044+.022*cos(1.83*a);
 const r=.009+.391*t**1.13+(.009+.027*t)*u*cos(a*1.49)+.022*t*sin(a*2.2);
 const y=.5-.952*t+t*(.045*sin(a+.77)+.021*cos(a*1.93)) +u*(w*t+.007);
 return [r*cos(a),y,r*sin(a)];
}
function track(path,steps,intensity){
 let prev=path(0);
 for(let i=1;i<=steps;i++){
  const t=i/steps,next=path(t);
  const alpha=intensity*(.48+.5*sin(Math.PI*t))*(.87+.13*cos(t*31));
  lines.push(...prev,alpha,...next,alpha);
  prev=next;
 }
}
for(const u of [-1,-.81,-.2,0,.12,.76,1])track(t=>ribbon(t,u),640,u===0?1.:Math.abs(u)===1?.65:.32);
for(let strand=0;strand<86;strand++){
 const shift=rand()*tau,turn=1.8+rand()*2.4;
 const envelope=.58+rand()*.41;
 for(let i=0;i<155;i++){
  const t=rand()**.73,a=shift+turn*t*tau;
  const r=(.011+.365*t**1.16)*envelope*(.93+.095*sin(36*t+shift))+.014*fuzz();
  const y=.497-.942*t+.035*t*sin(a+1.1)+.015*fuzz();
  polar(r,a,y,0,.001+rand()**2*.0036,.16+rand()**2*.8,rand());
 }
}
for(let i=0;i<5500;i++){
 const t=rand()**.64,a=rand()*tau;
 polar((.008+.38*t**1.09)*(.51+rand()*.65)+fuzz()*.029,a,.5-t*.945+.032*fuzz(),0,.0009+rand()**3*.0057,.14+.69*rand(),rand());
}
for(let i=0;i<10350;i++){
 const t=rand()**.85,u=(rand()<.64?fuzz()*.44:rand()*2-1);
 const [x,y,z]=ribbon(t,u);
 const s=(.002+.008*t)*(.5+rand());
 particle(x+fuzz()*s,y+fuzz()*s,z+fuzz()*s,1,.00092+rand()**3*.0029,.28+rand()*.68,.25+.71*rand());
}
for(let i=0;i<820;i++){
 const t=rand()**.71;
 if(i<260)particle(...ribbon(t,fuzz()),2,.0032+rand()**3*.009,.38+.56*rand(),.58+rand()*.41);
 else polar((.018+.37*t**1.07)*(.66+rand()*.45),tau*rand(),.494-.942*t+.023*fuzz(),2,.0035+rand()**3*.009,.45+.57*rand(),rand());
}
function shuffle(start,n){
 for(let i=n-1;i>0;i--){
  const a=(start+i)*8,b=(start+Math.floor(rand()*(i+1)))*8;
  for(let j=0;j<8;j++){let t=data[a+j];data[a+j]=data[b+j];data[b+j]=t}
 }
}
const count=data.length/8;
if(count!==30000)throw Error("Particle count mismatch");
shuffle(0,count);
for(let i=0;i<6100;i++){
 const a=tau*rand(),r=i<3200?.53*(rand()**.75):(.27+Math.floor(rand()*5)*.047)+.006*fuzz();
 polar(r,a,-.529+fuzz()*.007,4,.001+rand()**4*.0045,(.11+rand()*.56)*(i<3200?.64:1),rand());
}
for(let i=0;i<760;i++)particle(rand(),rand(),rand(),5,.0014+rand()**4*.006,.32+.7*rand(),rand());
for(let i=0;i<145;i++)particle(rand(),rand(),rand(),6,.005+rand()**2*.062,.018+.096*rand()**2,rand()*.72);
const vs=`
attribute vec4 pos,attr;
uniform vec2 res,center;
uniform float unit,clock,angle,spread,love,zoom;
varying mediump vec4 shade;
varying mediump float kind;
void main(){
 float seed=attr.w, t=clock, k=pos.w, size=attr.x, b=attr.y, color=attr.z;
 kind=k;
 vec3 p=pos.xyz;
 vec2 pt;
 float depth=1.;
 float wave=sin(t*(1.3+seed*2.)+seed*637.);
 float flash=pow(max(0.,wave),12.);
 if(k<4.){
  float phase=seed*349.;
  float rad=(.15+1.03*fract(seed*119.))*spread;

  if(k==0.){
   b*=1.04+.23*sin(4.3*seed+t*1.4);
  }
  if(k==1.){
   float ray=pow(max(0.,cos(34.*p.y-3.8*t)),8.);
   b*=(.77+1.13*ray)*(1.-pos.y*.79);size*=1.3+ray*.76;
  }
  p+=rad*vec3(sin(phase+t*.14),cos(seed*113.+t*.11),cos(phase+t*.14));
  float a=angle+spread*(.13*t+2.2*pos.y+1.64);
  p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
  if(spread>.0001){
   float orbit=fract(seed*211.);
   float arm=orbit*5.8+1.570796*floor(4.*fract(seed*373.))+angle+t*.14;
   float jitter=(fract(seed*473.)-.5)*(.37+orbit*.52);
   vec3 galaxy=vec3(orbit*cos(arm+jitter),orbit*sin(arm+jitter),cos(phase)*.29);
   galaxy.xy*=vec2(1.29,.75);
   galaxy.y+=.24*galaxy.x+.21*sin(seed*184.)*orbit;
   p=mix(p,galaxy,.79*smoothstep(.18,1.,spread));
  }
  if(love>0.){
    float h=seed*6.283185, s=pow(fract(seed*442.),.22);
    float w=sin(h);
    vec3 heart=vec3(16.*w*w*w,13.*cos(h)-5.*cos(2.*h)-2.*cos(3.*h)-cos(4.*h),5.*sin(phase))*.025*s;
    heart.y+=.045;
    heart*=1.+.022*sin(t*3.);
    p=mix(p,heart,love);
  }
  p.x*=1.+spread*max(0.,res.x/res.y-1.)*.76;
  depth=3.5/(3.5-p.z);
  pt=center+unit*zoom*depth*vec2(p.x,p.y-.075*p.z);
  float focus=.14+.062*sin(t*.37)+.13*(zoom-1.);
  float coc=smoothstep(.065,.44,abs(p.z-focus))*(1.-.68*max(spread,love));
  size*=zoom*depth*(1.+(k==0.?1.52:.7)*coc);
  b*=(1.-.47*coc)*(.61+.54*fract(seed*737.));
  if(k==0.)size*=1.34;
  b*=mix(.28,1.,smoothstep(-.26,.075,p.z))*(.82+.23*wave);
  if(k==2.){b*=.74+flash*1.4;size*=1.+.53*flash;}
  if(k==1.)b*=mix(.66,1.,smoothstep(-.08,.02,p.z));
 }else if(k==4.){
  float a=angle*.35;
  p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
  pt=center+unit*vec2(p.x*zoom,zoom*(p.y-.088*p.z));
  b*=(1.0+wave*.38)*(1.-.82*max(love,spread));
 }else{
  pt=res*vec2(fract(p.x+.016*sin(t*.34+seed*63.)+.003*t*p.z),fract(p.y-t*(.007+.036*p.z)*(k==6.?.42:1.)));
  b*=.7+.29*wave;
  size*=clamp(res.y/unit,1.,1.6);
 }
 vec3 tint=mix(vec3(.94,.51,.17),vec3(1.,.798,.487),smoothstep(.0,.65,color));
 tint=mix(tint,vec3(1.,.957,.814),smoothstep(.67,1.,color));
 if(k==5.){size*=.63+.58*p.z;b*=.45+.38*p.z;}
 if(k==6.){tint=vec3(1.,.745,.436);b*=.72+.26*wave;}
 float px=size*unit;
 if(k==2.)px*=9.;
 if(k==6.)px*=1.6;
 if(k!=2. && k!=3. && k!=6.){b*=min(1.,px*.96);px*=1.65;}
 shade=vec4(tint*b,b);
 gl_PointSize=max(1.35,px);
 gl_Position=vec4(2.*pt/res-1.,k<4.?-.5*p.z-(k==1.?.063:k==2.?.038:.017):.96,1.);
}`;
const fs=`
precision mediump float;
varying mediump vec4 shade;
varying mediump float kind;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;
 float r=length(uv);
 vec3 c=shade.rgb;
 float alpha=0.;
 if(kind==2.){
  float ray=pow(max(0.,1.-r),4.)*(.006/(abs(uv.x)+.006)+.006/(abs(uv.y)+.006));
  c=c*(.32*exp(-4.9*r)+.6*ray+1.3*exp(-210.*r*r))+vec3(1.,.93,.72)*shade.a*exp(-600.*r*r);
 }else if(kind==7.){
  float a=atan(uv.y,uv.x);
  float edge=abs(sin(a*3.))*r;
  c*=(.32*exp(-3.*r*r)+.85*(1.-smoothstep(.02,.16,edge)))*(1.-smoothstep(.52,1.,r));
 }else if(kind==6.){
  c*=(.43+.35*smoothstep(.36,.76,r))*(1.-smoothstep(.68,1.,r))+.25*exp(-5.*r*r);
 }else{c*=exp(-5.7*r*r);}
 gl_FragColor=vec4(c,alpha);
}`;
let renderer,ctx,world,camera,cloud,uniform={},target,low,blur,quad,post;
let level=navigator.hardwareConcurrency<=2||navigator.deviceMemory<=2?1:0;
const budgets=[30000,21000,13500,8500];
function init(){
 if(!gl){ctx=sky.getContext('2d');return}
 const T=THREE;
 renderer=new T.WebGLRenderer({canvas:sky,context:gl,alpha:true,antialias:false});
 renderer.setClearColor(0,0);
 world=new T.Scene();camera=new T.Camera();
 for(const name of ['res','center','unit','clock','angle','love','spread','zoom'])
  uniform[name]={value:['res','center'].includes(name)?new T.Vector2():0};
 const material=new T.RawShaderMaterial({uniforms:uniform,vertexShader:'precision highp float;\n'+vs,fragmentShader:fs,
  transparent:true,blending:T.AdditiveBlending,blendSrc:T.OneFactor,premultipliedAlpha:true,depthWrite:false});
 function points(first,last){
  const geo=new T.BufferGeometry(),buf=new T.InterleavedBuffer(new Float32Array(data.slice(first*8,last*8)),8);
  geo.setAttribute("pos",new T.InterleavedBufferAttribute(buf,4,0));
  geo.setAttribute("attr",new T.InterleavedBufferAttribute(buf,4,4));
  geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));
  const obj=new T.Points(geo,material);obj.frustumCulled=false;world.add(obj);return geo;
 }
 cloud=points(0,count);points(count,data.length/8);
 // Thin filaments remain crisp between the points, even when zoomed in.
 const lineGeometry=new T.BufferGeometry();
 const lineBuffer=new T.InterleavedBuffer(new Float32Array(lines),4);
 lineGeometry.setAttribute('position',new T.InterleavedBufferAttribute(lineBuffer,3,0));
 lineGeometry.setAttribute('weight',new T.InterleavedBufferAttribute(lineBuffer,1,3));
 const filaments=new T.LineSegments(lineGeometry,new T.ShaderMaterial({
  uniforms:uniform,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`
   attribute float weight;
   uniform float angle,zoom,unit,love,spread,clock;
   uniform vec2 center,res;
   varying float lum;
   void main(){
    vec3 p=position;
    float a=angle;
    p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
    float v=3.5/(3.5-p.z);
    vec2 pt=center+zoom*unit*v*vec2(p.x,p.y-.075*p.z);
    float shine=.83+.36*sin(32.*p.y-clock*3.4);
    lum=weight*shine*mix(.34,1.36,smoothstep(-.19,.055,p.z))*(1.-smoothstep(.0,.13,spread+love));
    gl_Position=vec4(2.*pt/res-1.,0.,1.);
   }`,
  fragmentShader:'varying float lum;void main(){gl_FragColor=vec4(1.,.8,.51,lum);}'
 }));
 filaments.frustumCulled=false;world.add(filaments);

 // Separate quarter-resolution highlight extraction and two-pass Gaussian bloom.
 target=new T.WebGLRenderTarget(1,1);low=new T.WebGLRenderTarget(1,1,{depthBuffer:false});blur=low.clone();
 post=new T.Scene();
 quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{...uniform,src:{value:target.texture},glow:{value:low.texture},stepUV:{value:new T.Vector2()},pass:{value:0}},
  depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D src,glow;
   uniform vec2 center,res;
   uniform float zoom,unit,love,spread,clock;
   uniform vec2 stepUV;
   uniform int pass;
   varying vec2 uv0;
   void main(){
    vec3 c=texture2D(src,uv0).rgb;
    if(pass==0){
     vec2 d=stepUV,inv=vec2(d.x,-d.y);
     c=.25*(texture2D(src,uv0+d).rgb+texture2D(src,uv0-d).rgb+texture2D(src,uv0+inv).rgb+texture2D(src,uv0-inv).rgb);
     c*=smoothstep(.12,.61,dot(c,vec3(.32,.58,.1)));
    }else if(pass==3){
          vec2 p=(uv0*res-center)/(unit*zoom);
     float fade=1.-smoothstep(.0,.68,spread+love);
     vec3 smudge=texture2D(glow,uv0).rgb;
     c+=smudge*vec3(.64,.52,.42);
     // Integrate forward scattering in the low mist under the star.
     vec2 ray=vec2(p.x,.52-p.y);
     float dist=length(ray);
     float theta=atan(ray.x,max(.001,ray.y));
     float beam=.24+.16*sin(theta*14.+sin(clock*.25))+.093*sin(37.*theta-clock*.19)+.078*sin(63.*theta+.57);
     float mist=.55+.45*sin(p.x*7.+p.y*14.+sin(p.x*17.-clock*.18)+clock*.28);
     vec3 veil=vec3(1.,.755,.448)*(.128*exp(-4.9*dist)+.048*beam*exp(-1.1*dist)*smoothstep(.0,.07,ray.y)*(.67+.33*mist));
     float width=.032+.405*max(0.,ray.y);
     float outside=mix(1.,smoothstep(.64,1.36,abs(p.x)/width),smoothstep(0.,.12,ray.y));
     c+=fade*veil*(.19+.81*outside);
     // A broken, soft reflection on a dark floor coated in fine frost.
     float floorY=-.558+.019*cos(8.*p.x);
     float gap=floorY-p.y;
     float base=exp(-3.5*p.x*p.x);
     if(gap>0.&&gap<.22){
      float h=fract(sin(dot(floor(uv0*res),vec2(12.139,28.27)))*34112.);
      vec2 at=vec2(p.x+.03*gap*sin(gap*242.)+.004*(h-.5),floorY+gap*.84+.009*h);
      vec3 refl=texture2D(glow,(at*unit*zoom+center)/res).rgb;
      c+=refl*exp(-gap*20.)*(.34+.22*h)*base*smoothstep(.0,.026,gap)*fade;
     }
     c+=vec3(.108,.076,.044)*exp(-pow(abs(gap)*24.,2.))*base*fade;
     // Compress the shoulder of the tonal curve while keeping shadows open.
     vec3 shoulder=max(vec3(0.),c-.57);
     c=min(c,vec3(.57))+.439*(1.-exp(-shoulder*2.65));
     c=mix(c,vec3(dot(c,vec3(.26,.64,.1))),.09);

    }else{
     c*=.227;
     for(int j=-1;j<=1;j+=2){
      c+=texture2D(src,uv0+stepUV*1.3846*float(j)).rgb*.316;
      c+=texture2D(src,uv0+stepUV*3.2308*float(j)).rgb*.0703;
     }
    }
    gl_FragColor=vec4(c,1.);
   }`
 }));
 quad.frustumCulled=false;post.add(quad);
}
function render(){
 renderer.setRenderTarget(target);renderer.render(world,camera);
 function filter(n,source,dest,x,y){
  const u=quad.material.uniforms;u.pass.value=n;u.glow.value=n===3?low.texture:null;u.src.value=source.texture;
  u.stepUV.value.set(x,y);renderer.setRenderTarget(dest);renderer.render(post,camera);
 }
 filter(0,target,low,1/W,1/H);
 filter(1,low,blur,1.23/low.width,0);filter(2,blur,low,0,1.23/low.height);
 filter(3,target,null,0,0);
}
init();
let W,H,U,X,Y,dpr;
function resize(){
 dpr=Math.min(window.devicePixelRatio||1,[2.2,1.7,1.35,1][level],Math.sqrt(3200000/(scene.clientWidth*scene.clientHeight)));
 if(location.hash==="#wallpaper")dpr=Math.min(3.5,devicePixelRatio);
 W=Math.round(scene.clientWidth*dpr);H=Math.round(scene.clientHeight*dpr);
 const wide=scene.clientHeight<=600&&W>H;
 const top=wide?.09*H:document.querySelector('header').getBoundingClientRect().bottom*dpr+H*.077;
 const base=wide?.905*H:document.querySelector('footer').getBoundingClientRect().top*dpr-H*.043;
 U=Math.min(W*1.065,(base-top)/1.111);X=W/2;Y=H-(base+top)/2+.033*U;
 if(document.body.classList.contains("wallpaper")){
  U=Math.min(W*1.075,H*.686);Y=H*.465;
 }
 if(gl){
  renderer.setSize(W,H,false);target.setSize(W,H);low.setSize(Math.ceil(W/4),Math.ceil(H/4));blur.setSize(low.width,low.height);
  uniform.res.value.set(W,H);uniform.center.value.set(X,Y);uniform.unit.value=U;
  cloud.setDrawRange(0,budgets[level]);sky.dataset.particles=budgets[level];
 }else{sky.width=W;sky.height=H}
 drawStar();
}
function drawStar(){
 const c=star.getContext('2d'),s=star.width=star.height=480;
 star.style.width=star.style.height=U*.43/dpr+"px";
 c.translate(s/2,s/2);c.scale(1.3,1.3);
 let g=c.createRadialGradient(0,0,1,0,0,180);
 for(let [t,col] of [[0,'#fff9cb'],[.12,'#ffcf7275'],[.35,'#ffb95424'],[1,'#f1950000']])g.addColorStop(t,col);
 c.fillStyle=g;c.fillRect(-180,-180,360,360);
 for(let i=0;i<16;i++){
  c.rotate(tau/16);let h=i%4===3?157:i%2===1?93:54;
  let gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#ffefabc9');gr.addColorStop(1,'#ffcc4700');
  c.fillStyle=gr;c.beginPath();c.moveTo(-2,0);c.lineTo(0,h);c.lineTo(2,0);c.fill();
 }
 const point=i=>[sin(i*tau/10)*(i%2?16:39),-cos(i*tau/10)*(i%2?16:39)];
 for(let i=0;i<10;i++){
  const v=point(i),w=point(i+1);
  let gr=c.createLinearGradient(0,0,...(i%2?w:v));gr.addColorStop(0,'#fff4cd');gr.addColorStop(.68,i%2?'#d8963345':'#ffe4a79a');gr.addColorStop(1,'#ffdf8b');
  c.fillStyle=gr;c.beginPath();c.moveTo(0,0);c.lineTo(...v);c.lineTo(...w);c.closePath();c.fill();c.strokeStyle="#fff5d069";c.lineWidth=.8;c.stroke();
 }
 c.beginPath();for(let i=0;i<=10;i++)c.lineTo(...point(i));c.strokeStyle='#fff5bc';c.lineWidth=1.7;c.stroke();
}
window.addEventListener("resize",resize);
new ResizeObserver(resize).observe(scene);
document.fonts.ready.then(resize);
sky.onwebglcontextlost=e=>e.preventDefault();
sky.onwebglcontextrestored=()=>{resize()};
resize();
document.addEventListener("visibilitychange",()=>{sample=0});
let burst=reduced?0:1,heart=0,z=1,last=0,time=0;
function fallback(){
 ctx.clearRect(0,0,W,H);
 ctx.fillStyle='#ffe2a0';
 for(let i=0;i<data.length;i+=24){
  let [x,y,q,k,s,b,col,r]=data.slice(i,i+8);
  if(k>4)continue;
  let u=x*cos(angle)-q*sin(angle),v=y;
  if(k<4){
   u+=burst*.54*sin(r*43+time*.22);v+=burst*.58*cos(r*84+time*.2);
   u+=(.4*sin(r*tau)**3*(r*137%1)**.24-u)*heart;
   v+=(.025*(13*cos(r*tau)-5*cos(2*r*tau)-2*cos(3*r*tau)-cos(4*r*tau))*(r*137%1)**.24-v)*heart;
  }else v-=.08*q;
  ctx.globalAlpha=clamp(b*(.84+.2*sin(time+r*100)),0,1);
  const a=Math.max(1,s*U);ctx.fillRect(X+u*U*z,Y-v*U*z,a,a);
 }
}
let sample=0,frames=0,begin=0;
let opening=!reduced;
sky.addEventListener("pointerdown",()=>{opening=false});
function animate(now){
 requestAnimationFrame(animate);
 if(document.hidden||now-last<(reduced?33:14))return;
 if(!begin)begin=now;
 const dt=Math.min(.06,(now-last)/1000);last=now;
 if(!reduced&&gl&&level<3&&now-begin>2800){
  if(!sample){sample=now;frames=0}
  frames++;
  if(now-sample>=2600){
   if(frames*1000/(now-sample)<39){level++;resize()}
   sample=0;
  }
 }
 if(!reduced)time+=dt;
 const f=1-Math.exp(-dt*(reduced?14:4.6));
 if(opening&&now-begin<2000&&mode==='tree'&&heart===0){
  const k=(now-begin)/2000;
  burst=(1-k)*(1-k)*(1+2*k);
 }else {opening=false;burst+=((mode==='galaxy'?1:0)-burst)*f;}
 heart+=((mode==='heart'?1:0)-heart)*f;
 z+=(scale-z)*f*1.55;
 if(now>hold&&!reduced)angle+=dt*.082;
 angle+=spin*dt;spin*=Math.exp(-dt*4.7);
 if(gl){
  for(const [name,v] of Object.entries({angle,spread:burst,love:heart,zoom:z,clock:time}))uniform[name].value=v;
  render();
 }else fallback();
 star.style.left=X/dpr+'px';star.style.top=(H-Y-.52*U*z)/dpr+'px';
 star.style.opacity=Math.max(0,1-2*(burst+heart));
 star.style.transform='translate(-50%,-50%) scale('+z*(1+.035*sin(time*2.6))+')';
}
requestAnimationFrame(animate);
})();
