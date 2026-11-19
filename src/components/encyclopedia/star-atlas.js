// Canvas composition approved in the local star-atlas preview.
// The React host owns routes and live counts; this module owns drawing and motion.
const paintedEyes = new WeakMap()

export function measureAtlasEyeball(canvas) {
  const eye = paintedEyes.get(canvas)
  if (!eye?.radius) return null
  const rect = canvas.getBoundingClientRect()
  return { x: rect.left + eye.x, y: rect.top + eye.y, radius: eye.radius }
}

export function mountStarAtlas(root, { onSelect, onHover } = {}) {
let disposed=false,enabled=true;
const events=new AbortController();
const listen=(target,type,handler)=>target.addEventListener(type,handler,{signal:events.signal});
const scene=root.querySelector('.ca-scene'),canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false});
const paintedEye = { x: 0, y: 0, radius: 0 }
paintedEyes.set(canvas, paintedEye)
const buttons=[...root.querySelectorAll('.ca-node')],motion=root.querySelector('.ca-motion'),slider=root.querySelector('input');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const records=[
 {id:'gallery',name:'留影',en:'GALLERY',note:'A fragment held against oblivion.',zh:'风景与片刻，收录于海陆图志。',xy:[.125,.49],mobile:[.24,.49]},
 {id:'beasts',name:'敌对物种',en:'BESTIARY',note:'Some constellations have teeth.',zh:'异类的形迹，标记于边界之外。',xy:[.315,.285],mobile:[.23,.645]},
 {id:'factions',name:'势力',en:'FACTIONS',note:'Every oath draws an orbit.',zh:'不同的立场，沿各自的轨道交汇。',xy:[.295,.745],mobile:[.25,.815]},
 {id:'aeons',name:'神',en:'AEONS',note:'The eye remembers every star.',zh:'神名与权柄，在星图中留下坐标。',xy:[.56,.475],mobile:[.50,.265]},
 {id:'characters',name:'角色',en:'CHARACTERS',note:'A life is a wandering star.',zh:'行于世间者，各有未尽的轨迹。',xy:[.775,.785],mobile:[.75,.815]},
 {id:'terms',name:'专有名词',en:'LEXICON',note:'To name a thing is to find its star.',zh:'用词语为这个世界建立坐标。',xy:[.88,.53],mobile:[.77,.645]},
 {id:'artifacts',name:'圣物',en:'ARTIFACTS',note:'What remains continues to speak.',zh:'器物留存着时间与力量的回响。',xy:[.80,.285],mobile:[.76,.49]}
];
let theme='day',selected='aeons',hovered=null,lunar=12,playing=!reduced.matches,time=0,w=1000,h=625,dpr=1,points={},frame=0,last=0,visible=true,lookX=0,lookY=0,targetX=0,targetY=0;
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const config={blue:'#213992',grain:.38};
let seed=170031;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const noise=document.createElement('canvas');noise.width=1000;noise.height=850;const nc=noise.getContext('2d'),nd=nc.createImageData(1000,850);
for(let i=0;i<nd.data.length;i+=4){const b=rand()<.53?0:255;nd.data[i]=nd.data[i+1]=nd.data[i+2]=b;nd.data[i+3]=Math.pow(rand(),2)*37;}nc.putImageData(nd,0,0);
const stars=Array.from({length:360},()=>({x:rand(),y:rand(),r:.2+rand()*.65,a:.1+rand()*.7,t:rand()*TAU}));
const specks=Array.from({length:9500},()=>({x:rand(),y:rand(),a:rand(),s:.35+rand()*.9}));
const base=document.createElement('canvas'),bctx=base.getContext('2d');let c=ctx;
const line=(a,b,col,width=.6)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=width;c.stroke();};
function poly(p,fill,stroke,width=.6){c.beginPath();p.forEach((a,i)=>i?c.lineTo(...a):c.moveTo(...a));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function circle(x,y,r,fill,stroke,width=.6){c.beginPath();c.arc(x,y,Math.max(.01,r),0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}}
function ellipse(x,y,rx,ry,a,col,width=.6,start=0,end=TAU){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),a,start,end);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function star(x,y,r,col){poly([[x,y-r],[x+r*.23,y-r*.22],[x+r,y],[x+r*.23,y+r*.22],[x,y+r],[x-r*.23,y+r*.22],[x-r,y],[x-r*.23,y-r*.22]],col);}
function diamond(x,y,r,col){poly([[x,y-r],[x+r*.56,y],[x,y+r],[x-r*.56,y]],col);}
function palette(){return theme==='day'?{paper:'#f2efe6',ink:'#252b38',blue:config.blue,line:'rgba(37,48,69,.26)',soft:'rgba(37,48,69,.12)',star:'#344773',phase:'#ece7d9'}:{paper:'#1b1d24',ink:'#e4e0d3',blue:'#8999d5',line:'rgba(224,224,211,.28)',soft:'rgba(224,224,211,.12)',star:'#e5e3d4',phase:'#e7e2d4'};}
function buildBase(){
 base.width=Math.round(w*dpr);base.height=Math.round(h*dpr);
 c=bctx;c.setTransform(dpr,0,0,dpr,0,0);
 const p=palette(),mobile=w<=680,gold='#b18b50',blue='#24438f';
 c.fillStyle=p.paper;c.fillRect(0,0,w,h);
 const arch=offset=>{c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h*.28+offset);c.quadraticCurveTo(w*.52,h*.015+offset,0,h*.26+offset);c.closePath();};
 arch(13);c.fillStyle='#c4ccdc';c.fill();
 arch(0);c.fillStyle=blue;c.fill();
 c.beginPath();c.moveTo(0,h*.26-9);c.quadraticCurveTo(w*.52,h*.015-9,w,h*.28-9);c.strokeStyle='#dcc48f';c.lineWidth=.8;c.stroke();
 // Fine architectural borders, open in the middle rather than boxed panels.
 line([w*.035,h*.035],[w*.965,h*.035],'#d5bc8055',.7);
 for(const x of [.035,.965]){diamond(w*x,h*.035,3.5,'#e3c993');line([w*x,h*.035],[w*x,h*.105],'#d5bc8077',.7);}
 c.fillStyle=blue;c.fillRect(0,h*.973,w,h*.027);
 line([0,h*.973-5],[w,h*.973-5],'#b18b5077',.7);
 if(!mobile){
  // A cropped geometric quadrant anchors the lower-left paper field.
  const ox=-w*.045,oy=h*.91;
  for(const radius of [.16,.18,.225])ellipse(ox,oy,w*radius,h*radius,0,'#24438f20',.65,-1.35,.1);
  for(let i=0;i<19;i++){const a=-1.35+i*.076;line([ox+Math.cos(a)*w*.18,oy+Math.sin(a)*h*.18],[ox+Math.cos(a)*(w*.18+5),oy+Math.sin(a)*(h*.18+5)],'#b18b5088',.65);}
  // Two measured diagonals preserve the original constructivist vocabulary.
  line([w*.06,h*.68],[w*.40,h*.24],'#24438f24',.65);
  line([w*.09,h*.71],[w*.43,h*.27],'#24438f14',.5);
  diamond(w*.09,h*.71,3,gold);diamond(w*.40,h*.24,3,gold);
 }
 c.save();c.globalAlpha=.34;c.drawImage(noise,0,0,w,h);c.restore();
 for(const s of stars){const upper=s.y<.16;c.globalAlpha=s.a*(upper?.65:.25);circle(s.x*w,s.y*h,s.r,upper?'#f2e5c5':blue);}
 c.globalAlpha=1;c=ctx;
}

function stellarPoint(angle,spread=1){
 return [w*(.5+.36*Math.cos(angle)*spread),h*(.43+.27*Math.sin(angle)*spread)];
}
function phaseMoon(x,y,r,phase,outline=true){
 const p=palette(),bright=p.phase,dark=config.blue;circle(x,y,r,dark,outline?p.line:null,.6);
 c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();c.fillStyle=bright;
 const v=(phase%1+1)%1,term=Math.cos(v*TAU);c.beginPath();
 if(v<.5){c.moveTo(x,y-r);c.arc(x,y,r,-PI/2,PI/2,false);for(let j=0;j<=60;j++){const yy=1-j/30,xx=term*Math.sqrt(Math.max(0,1-yy*yy));c.lineTo(x+xx*r,y+yy*r);}}
 else{c.moveTo(x,y-r);c.arc(x,y,r,-PI/2,PI/2,true);for(let j=0;j<=60;j++){const yy=1-j/30,xx=term*Math.sqrt(Math.max(0,1-yy*yy));c.lineTo(x+xx*r,y+yy*r);}}
 c.closePath();c.fill();
 c.fillStyle=bright;for(let i=0;i<110;i++){const s=specks[i+200];const nx=s.x*2-1,ny=s.y*2-1;if(nx*nx+ny*ny<1 && s.a>(nx+1)*.5){c.globalAlpha=.55;c.fillRect(x+nx*r,y+ny*r,s.s*.65,s.s*.65);}}
 c.restore();
}
function orbits(){
 const mobile=w<=680,gold='#b18b50',eye=points.aeons;
 if(!eye)return;
 if(mobile){
  ellipse(w*.5,h*.56,w*.40,h*.33,0,'#24438f24',.6,.2,TAU-.2);
 }else{
  // The same projected ellipse positions the seals and draws their orbital tracks.
  for(const spread of [.95,1,1.07]){
   c.beginPath();for(let i=0;i<=180;i++){const q=stellarPoint(i/180*TAU,spread);i?c.lineTo(...q):c.moveTo(...q);}
   c.strokeStyle=spread===1?'#b18b5088':'#24438f27';c.lineWidth=spread===1?.9:.6;c.stroke();
  }
  for(let i=0;i<12;i++){
   const a=i/12*TAU+time*.007,q=stellarPoint(a);
   phaseMoon(q[0],q[1],i%2?3:4.5,(lunar/29+i/12)%1);
  }
  for(let i=0;i<60;i++){
   const a=i/60*TAU;line(stellarPoint(a,1.065),stellarPoint(a,i%5===0?1.084:1.074),'#b18b5066',.65);
  }
  // A small lunar frieze sits in the cobalt arch.
  const spacing=Math.min(28,w*.018),cx=w*.74,cy=h*.078;
  line([cx-spacing*3.8,cy],[cx+spacing*3.8,cy],'#ddc99c66',.6);
  for(let i=0;i<7;i++)phaseMoon(cx+(i-3)*spacing,cy,3.8,(i/6+lunar/290)%1,false);
  diamond(cx-spacing*4.2,cy,3,'#ddc99c');diamond(cx+spacing*4.2,cy,3,'#ddc99c');
 }
 const target=points[hovered||selected];
 if(target&&target!==eye){
  c.save();c.setLineDash([1,5]);line([eye.x,eye.y],[target.x,target.y],'#b18b5088',.7);c.restore();
  const t=.5+Math.sin(time*.45)*.17;star(lerp(eye.x,target.x,t),lerp(eye.y,target.y,t),3,gold);
 }
}
function godEye(){
 const p={...palette(),paper:"#eeeade"},q=points.aeons,r=q.r,blue=config.blue;
 c.save();c.translate(q.x,q.y);c.rotate(0);
 ellipse(0,0,r*1.43,r*1.43,0,p.line,.65,.19,TAU-.45);
 ellipse(0,0,r*1.59,r*1.59,0,p.soft,.6,1.45,5.85);
 for(let i=0;i<59;i++){const a=-2.9+i*.097;const len=i%5===0?8:3;line([Math.cos(a)*r*1.46,Math.sin(a)*r*1.46],[Math.cos(a)*(r*1.46+len),Math.sin(a)*(r*1.46+len)],p.line,.5);}
 const body=()=>{c.beginPath();c.moveTo(-r*1.83,0);c.bezierCurveTo(-r*.73,-r*1.19,r*.73,-r*1.19,r*1.83,0);c.bezierCurveTo(r*.73,r*1.19,-r*.73,r*1.19,-r*1.83,0);c.closePath();};
 body();
 const rim=Math.max(5,r*.09);
 c.save();c.lineJoin='round';
 c.strokeStyle='#b18b50';c.lineWidth=rim+2;c.stroke();
 c.strokeStyle='#f2efe6';c.lineWidth=rim;c.stroke();
 c.fillStyle=blue;c.fill();c.restore();
 c.save();body();c.clip();
 c.fillStyle='#ede9dc';
 for(let i=0;i<specks.length;i++){const s=specks[i];const x=(s.x-.5)*r*4,y=(s.y-.5)*r*2;const edge=(x/r*.25-y/r*.8+.2);if(s.a<edge*.67){c.globalAlpha=.65+s.a*.35;c.fillRect(x,y,s.s,s.s);}}
 c.globalAlpha=1;
 paintedEye.x=q.x+lookX*5;paintedEye.y=q.y+lookY*3;paintedEye.radius=r*.72;
 circle(lookX*5,lookY*3,paintedEye.radius,p.paper,null);circle(lookX*5,lookY*3,r*.59,'#1e2b6d',null);
 phaseMoon(lookX*5,lookY*3,r*.51,lunar/29,false);
 const pupil=.16+.035*Math.sin(lunar/29*TAU),px=lookX*5,py=lookY*3;c.beginPath();c.moveTo(px,py-r*.39);c.quadraticCurveTo(px+r*pupil,py,px,py+r*.39);c.quadraticCurveTo(px-r*pupil,py,px,py-r*.39);c.fillStyle='#1a223a';c.fill();
 for(let i=0;i<80;i++){const a=i/80*TAU;line([px+Math.cos(a)*r*.605,py+Math.sin(a)*r*.605],[px+Math.cos(a)*r*(i%5===0?.702:.675),py+Math.sin(a)*r*(i%5===0?.702:.675)],'rgba(28,44,100,.55)',.45);}
 circle(lookX*5-r*.09,lookY*3-r*.16,r*.035,p.paper);
 for(let j=0;j<19;j++){const x=-r*1.7+j*r*.188;const f=Math.sqrt(Math.max(0,1-(x/r/1.8)**2));line([x,-r*.71*f],[x*.91,-r*.87*f],p.paper,.45);}
 c.restore();
 for(const side of [-1,1]){c.beginPath();c.moveTo(-r*2.12,side*r*.04);c.bezierCurveTo(-r*.68,side*r*1.4,r*.68,side*r*1.4,r*2.12,side*r*.04);c.strokeStyle=p.line;c.lineWidth=.65;c.stroke();}
 line([0,-r*1.87],[0,-r*.9],p.blue,.65);diamond(0,-r*1.95,5,p.blue);star(0,-r*1.45,4,p.blue);
 const angle=time*.045;for(let i=0;i<4;i++){const a=angle+i*PI/2+.35;const x=Math.cos(a)*r*1.43,y=Math.sin(a)*r*1.43;phaseMoon(x,y,3.9,(i/4+lunar/29)%1,false);}
 c.restore();
 line([q.x,q.y+r*1.15],[q.x,q.y+r*1.15+18],p.blue,.65);diamond(q.x,q.y+r*1.15+22,3,p.blue);
}
function paint(){
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.drawImage(base,0,0,base.width,base.height,0,0,w,h);c=ctx;
 if(!points.aeons)return;orbits();godEye();
 const p=palette();
 for(let i=0;i<14;i++){const s=stars[i];const a=.22+(Math.sin(time*.55+s.t)+1)*.15;c.globalAlpha=a;star(s.x*w,s.y*h,1.6+s.r,p.star);}c.globalAlpha=1;
 scene.dataset.phase=String(lunar);scene.dataset.time=time.toFixed(3);scene.dataset.selected=selected;
}
function layout(){if(disposed||!root.isConnected)return;
 const sr=scene.getBoundingClientRect();w=sr.width;h=sr.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 scene.style.setProperty('--header-border-gap',`${Math.max(16,h*.025)}px`);
 buttons.forEach((b,i)=>{const mobile={aeons:[.5,.21],gallery:[.75,.79],artifacts:[.25,.79],beasts:[.23,.60],terms:[.24,.42],factions:[.76,.42],characters:[.77,.60]};const pos=w<=680?mobile[records[i].id]:records[i].xy;b.style.left=pos[0]*100+'%';b.style.top=pos[1]*100+'%';});
 buttons.forEach(b=>{if(b.dataset.id==='aeons')return;
 const scale={characters:1.16,factions:.94,gallery:1.40,beasts:.76,terms:.94,artifacts:1.16}[b.dataset.id];
 const baseSize=w<=680?Math.min(62,h*.072):Math.max(44,Math.min(116,w*.081,h*.125));
 b.style.setProperty('--orbit-size',(baseSize*scale).toFixed(2)+'px');
 b.dataset.orbitScale=scale.toFixed(3);
 });
 // Keep enlarged labels and medallions inside the viewport at short aspect ratios.
 // Every layout starts from the selected orbit coordinates, so resizing cannot drift.
 buttons.forEach(b=>{
 if(w>680){
 const angles={beasts:-120,gallery:60,factions:180,characters:120,terms:-60,artifacts:0};
 const angle=angles[b.dataset.id]*Math.PI/180;
 const anchor=b.dataset.id==='aeons'?[w*.5,h*.43]:stellarPoint(angle);
 const symbol=b.querySelector('.ca-symbol').getBoundingClientRect(),stage=scene.getBoundingClientRect();
 const dx=anchor[0]-(symbol.left-stage.left+symbol.width/2),dy=anchor[1]-(symbol.top-stage.top+symbol.height/2);
 b.style.left=(parseFloat(b.style.left)*w/100+dx)+'px';b.style.top=(parseFloat(b.style.top)*h/100+dy)+'px';
 }
 const rect=b.getBoundingClientRect(),symbol=b.querySelector('.ca-symbol').getBoundingClientRect(),bounds=scene.getBoundingClientRect();
 const pad=12,left=Math.min(rect.left,symbol.left)-bounds.left,right=Math.max(rect.right,symbol.right)-bounds.left;
 const top=Math.min(rect.top,symbol.top)-bounds.top,bottom=Math.max(rect.bottom,symbol.bottom)-bounds.top;
 const dx=left<pad?pad-left:right>w-pad?w-pad-right:0;
 const dy=top<pad?pad-top:bottom>h-pad?h-pad-bottom:0;
 if(dx)b.style.left=((b.style.left.endsWith('%')?parseFloat(b.style.left)*w/100:parseFloat(b.style.left))+dx)+'px';
 if(dy)b.style.top=((b.style.top.endsWith('%')?parseFloat(b.style.top)*h/100:parseFloat(b.style.top))+dy)+'px';
 });
 buttons.forEach(b=>{const r=b.querySelector('.ca-symbol').getBoundingClientRect();points[b.dataset.id]={x:r.left-sr.left+r.width/2,y:r.top-sr.top+r.height/2,r:b.dataset.id==='aeons'?r.height*.40:r.width*.37};});
 buildBase();paint();wake();
}
function ui(){scene.dataset.theme=theme;buttons.forEach(b=>b.setAttribute('aria-pressed',String(selected===b.dataset.id)));motion.textContent=playing?'静止星轨':'流转星轨';motion.setAttribute('aria-pressed',String(!playing));slider.value=lunar;root.querySelector('.ca-phase-value').textContent=String(Math.round(lunar)).padStart(2,'0')+' / 30';const r=records.find(x=>x.id===selected);root.querySelector('.ca-note-en').textContent=r.note;root.querySelector('.ca-note-zh').textContent=r.zh;root.querySelector('.ca-note-id').textContent='PL. '+String(records.indexOf(r)+1).padStart(2,'0')+'　/　'+r.en;}
let lunarClock=Math.acos(1-2*lunar/29);
function tick(now){frame=0;if(disposed||!enabled||!root.isConnected)return;const dt=Math.min((now-last)/1000||0,.05);last=now;if(playing&&!reduced.matches){time+=dt;lunarClock+=dt*Math.PI/30;lunar=29*(1-Math.cos(lunarClock))/2;slider.value=lunar;root.querySelector('.ca-phase-value').textContent=String(Math.round(lunar)).padStart(2,'0')+' / 30';}lookX=lerp(lookX,targetX,.08);lookY=lerp(lookY,targetY,.08);paint();if(visible&&!document.hidden&&((playing&&!reduced.matches)||Math.abs(lookX-targetX)>.003||Math.abs(lookY-targetY)>.003))frame=requestAnimationFrame(tick);}
function wake(){if(!disposed&&enabled&&!frame&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}}
buttons.forEach(b=>{const id=b.dataset.id;listen(b,'pointerenter',()=>{hovered=id;onHover?.();paint();wake();});listen(b,'pointerleave',()=>{hovered=null;paint();wake();});listen(b,'focus',()=>{hovered=id;onHover?.();paint();wake();});listen(b,'blur',()=>{hovered=null;paint();wake();});listen(b,'click',event=>{selected=id;const pt=points[id],eye=points.aeons;targetX=clamp((pt.x-eye.x)/w*4,-1,1);targetY=clamp((pt.y-eye.y)/h*4,-1,1);ui();root.querySelector('.ca-live').textContent='已选中'+records.find(r=>r.id===id).name;paint();wake();onSelect?.(id,event);});});

listen(slider,'input',()=>{lunar=Number(slider.value);lunarClock=Math.acos(1-2*lunar/29);ui();paint();wake();});
listen(motion,'click',()=>{playing=!playing;ui();paint();wake();});
listen(scene,'pointermove',e=>{if(reduced.matches||e.pointerType==='touch')return;const r=scene.getBoundingClientRect();targetX=((e.clientX-r.left)/w-.5)*2;targetY=((e.clientY-r.top)/h-.5)*2;wake();});listen(scene,'pointerleave',()=>{targetX=targetY=0;wake();});
requestAnimationFrame(()=>document.fonts.ready.then(layout));listen(window,'load',layout);listen(document.fonts,'loadingdone',layout);const resizeObserver=new ResizeObserver(layout);resizeObserver.observe(root.querySelector('.ca-primary .ca-symbol'));resizeObserver.observe(scene);const intersectionObserver=new IntersectionObserver(e=>{visible=e[0].isIntersecting;if(visible)wake();},{threshold:.01});intersectionObserver.observe(scene);
listen(document,'visibilitychange',()=>{if(!document.hidden)wake();});listen(reduced,'change',()=>{if(reduced.matches){playing=false;targetX=targetY=lookX=lookY=0;}ui();paint();wake();});
ui();layout();

return {
 setActive(active){enabled=active;if(active){last=performance.now();wake();}else{cancelAnimationFrame(frame);frame=0;}},
 destroy(){disposed=true;events.abort();resizeObserver.disconnect();intersectionObserver.disconnect();cancelAnimationFrame(frame);}
};
}
