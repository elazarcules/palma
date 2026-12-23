import {drawings,prayer,heart,clapFront,clapBack,shakeLeft,shakeRight} from "./gesture-polish.mjs";
/* Palma Gesture Library 4.3 — original vector artwork; dependency-free. */
export const MARK='M16 28V4 M16 12C12 7 7 7 3.5 10 M16 12C20 7 25 7 28.5 10 M16 15C11 13 7.8 16.5 6 20.5 M16 15C21 13 24.2 16.5 26 20.5';
export const GESTURES=[['thanks','תודה','🙏🏻',2400],['heart','לב','🫶🏻',2500],['thumbs','אהבתי','👍🏻',1550],['strong','כוח','💪🏻',1900],['wave','שלום','👋🏻',2100],['raised','יד מורמת','✋🏻',1550],['fingerheart','לב באצבעות','🫰🏻',1850],['victory','וי','✌🏻',1600],['left','שמאלה','👈🏻',1500],['right','ימינה','👉🏻',1500],['up','למעלה','☝🏻',1500],['call','נדבר','🤙🏻',1800],['handshake','לחיצת יד','🤝',2400],['clap','מחיאות כפיים','👏🏻',2400],['you','אתה','🫵🏻',1600]];
const mix=(a,b,t)=>a+(b-a)*t, clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)), L=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)), ease=t=>t*t*(3-2*t), out=t=>1-(1-t)**3;
const P=(x,y)=>[x,y], line=(a,b)=>[a,L(a,b,1/3),L(a,b,2/3),b];
function split(c,t){const [a,b,d,e]=c,ab=L(a,b,t),bd=L(b,d,t),de=L(d,e,t),l=L(ab,bd,t),r=L(bd,de,t),m=L(l,r,t);return [[a,ab,l,m],[m,r,de,e]];}
// Exact cubic subdivision. Each input subpath retains its shape, even when its number of segments differs.
function parse(s){const tok=s.match(/[MCLQ]|-?(?:\d*\.)?\d+/g);let i=0,cur,cs=[];while(i<tok.length){const cmd=tok[i++];const p=()=>P(+tok[i++],+tok[i++]);if(cmd==='M')cur=p();else if(cmd==='L'){const q=p();cs.push(line(cur,q));cur=q;}else if(cmd==='C'){const a=p(),b=p(),q=p();cs.push([cur,a,b,q]);cur=q;}else if(cmd==='Q'){const a=p(),q=p();cs.push([cur,L(cur,a,2/3),L(q,a,2/3),q]);cur=q;}else throw Error('Invalid path');}return cs;}
function norm(s,n=12){const cs=typeof s==='string'?parse(s):s;if(!cs.length||cs.length>n)throw Error('Unsupported path count');return cs.flatMap((seg,i)=>{const k=Math.floor(n/cs.length)+(i<n%cs.length?1:0);let a=seg;const out=[];for(let j=k;j>1;j--){const [x,y]=split(a,1/j);out.push(x);a=y;}return [...out,a];});}
const map=(paths,f)=>paths.map(cs=>cs.map(c=>c.map(f)));
const from=(list)=>list.map(s=>norm(s));
const rest=from(['M16 28L16 15L16 12L16 4','M16 12C12 7 7 7 3.5 10','M16 12C20 7 25 7 28.5 10','M16 15C21 13 24.2 16.5 26 20.5','M16 15C11 13 7.8 16.5 6 20.5']);
const shift=paths=>map(from(paths),([x,y])=>[x-8,y-8]);
const mirror=paths=>map(paths,([x,y])=>[32-x,y]);
const rot=(paths,a,cx=16,cy=16)=>map(paths,([x,y])=>[cx+(x-cx)*Math.cos(a)-(y-cy)*Math.sin(a),cy+(x-cx)*Math.sin(a)+(y-cy)*Math.cos(a)]);
const OPEN=from(['M16 28C16 26 16 24 16 23L16 17C14.5 12 15 3 15 -3.5','M16 17C12 16 8.3 12 8.3 5C8.3 2 8.4 .1 8.8 -.5','M16 17C19.2 15 21.5 10 21.5 5C21.5 2 21.4 .5 21.3 -1','M16 17C23 16 27.5 13 27.5 9C27.5 6.5 27.3 4 27 2.8','M16 23C11 24 6.5 22 4.2 18.5C2.5 16 2.5 14 2.1 12']);
// Pose drawings in 48-unit authoring coordinates. Five paths follow the same semantic stroke IDs.
const PALM=shift(['M23 24L23 3','M16 29L16 7','M30 26L30 6','M24 42C33 41 37 34 37 27L37 12','M24 42C14 41 13 33 9 28C7 25 5 24 3 24']);
const POSES=Object.fromEntries(Object.entries(drawings).map(([id,d])=>[id,shift(d)]));
POSES.left=mirror(POSES.right);POSES.raised=OPEN;POSES.wave=OPEN;
// Dual hands: second spine initially coincides with the first; absent branch strokes start at existing pivots.
const zero=q=>norm([line(q,q)]);
const restPair=[...rest.slice(0,2),zero([16,12]),zero([16,15]),rest[4],rest[0],zero([16,12]),rest[2],rest[3],zero([16,15])];
const sideOpen=shift(['M17 42C17 33 13 28 13 23C13 15 16 9 19 4','M13 23C8 20 7 14 8 9','M13 23C11 15 12 8 14 3','M13 23C18 17 20 12 22 9','M15 32C9 31 4 25 3 21']);
const pair=(left)=>[...left,...mirror(left)];
const PRAYER=shift(prayer), HEART=shift(heart);
const dualTargets={thanks:pair(PRAYER),heart:pair(HEART),clap:[...shift(clapFront),...shift(clapBack)],handshake:[...shift(shakeLeft),...shift(shakeRight)]};
const dualOpen=pair(sideOpen);
const fmt=n=>Math.abs(n)<.00005?'0':(+n.toFixed(4)).toString(), xy=q=>q.map(fmt).join(' '), path=cs=>'M'+xy(cs[0][0])+cs.map(c=>'C'+c.slice(1).map(xy).join(' ')).join('');
const blend=(a,b,t)=>a.map((cs,i)=>cs.map((c,j)=>c.map((q,k)=>L(q,b[i][j][k],t))));
const warp=(paths,angle,flex=0)=>map(paths,([x,y])=>{const h=clamp((28-y)/15),a=angle*ease(h),dx=x-16,dy=y-23;return [16+dx*Math.cos(a)-dy*Math.sin(a)+flex*h*h,23+dx*Math.sin(a)+dy*Math.cos(a)];});
const scale=(paths,n,cx=16,cy=22)=>map(paths,([x,y])=>[cx+(x-cx)*n,cy+(y-cy)*n]);
export const duration=Object.fromEntries(GESTURES.map(([id,,,ms])=>[id,ms]));
export const peakTime=Object.fromEntries(GESTURES.map(([id,,,ms])=>[id,Math.round(ms*(id==='wave'?.58:id==='clap'?.53:.60))]));
export function pose(id,ms,{palmStyle="connected"}={}){if(!Object.hasOwn(duration,id)||!Number.isFinite(ms))throw Error('Invalid gesture/time');const t=clamp(ms/duration[id]);if(t<=.055||t>=.965)return {d:MARK,width:3.6,rest:true,chains:rest};let g,width=3.6;
 if(dualTargets[id]){const s=ease(clamp((t-.055)/.20)),r=ease(clamp((.965-t)/.21)),splitAmount=Math.min(s,r),act=ease(clamp((t-.25)/.18))*ease(clamp(((id==='clap'?.80:.76)-t)/(id==='clap'?.09:.14)));let target=dualTargets[id];
  if(id==='clap'){const spread=.5+.5*Math.cos((t-.44)*Math.PI*2/.18),gap=3.2*spread*act;target=target.map((cs,i)=>cs.map(c=>c.map(([x,y])=>[x+(i<5?1:-1)*gap,y+(i<5?1:-1)*gap*.6])));}
  g=blend(restPair,blend(dualOpen,target,act),splitAmount);width=mix(3.6,2.65,splitAmount);
  if(id==='heart')g=scale(g,1+.035*act*Math.sin(Math.PI*clamp((t-.49)/.16)));
  if(id==='handshake')g=map(g,([x,y])=>[x,y+act*.9*Math.sin((t-.43)*Math.PI*12)]);
 }else{const amount=Math.min(out(clamp((t-.055)/.24)),ease(clamp((.965-t)/.23)));g=blend(rest,POSES[id],amount);
  if(id==='wave'||id==='raised'){const z=amount*4,j=Math.min(3,Math.floor(z)),u=z-j,seg=g[0][4+j];g[3][0][0]=split(seg,u)[0][3];}
  if(id==='wave'){const envelope=ease(clamp((t-.27)/.08))*ease(clamp((.77-t)/.12));g=warp(g,envelope*.31*Math.sin((t-.31)*Math.PI*2/.22),envelope*.45*Math.sin((t-.34)*Math.PI*2/.22));const z=amount*4,j=Math.min(3,Math.floor(z)),u=z-j;g[3][0][0]=split(g[0][4+j],u)[0][3];}
  if((id==='wave'||id==='raised')&&palmStyle==='outline'){const f=ease(clamp((t-.19)/.16))*ease(clamp((.86-t)/.13));let target=PALM;if(id==='wave'){const envelope=ease(clamp((t-.27)/.08))*ease(clamp((.77-t)/.12));target=warp(rot(target,-.28,16,34),envelope*.23*Math.sin((t-.31)*Math.PI*2/.22));}g=blend(g,target,f);}
  else if(id==='call')g=rot(g,.12*Math.sin((t-.28)*Math.PI*2/.23)*ease(clamp((t-.30)/.08))*ease(clamp((.76-t)/.12)),16,28);
  else if(id==='strong'||id==='thumbs'||id==='you')g=scale(g,1+.045*Math.sin(Math.PI*clamp((t-.29)/.16))*amount);
 }
 return {d:g.map(path).join(' '),width,rest:false,chains:g};}
export function playMark(element,id,{reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches,onFrame=()=>{},speed=1}={}){if(!Object.hasOwn(duration,id)||!Number.isFinite(speed)||speed<=0)throw Error('Invalid playback');let frame=0,start=null,done=false;const render=ms=>{const v=pose(id,ms);element.setAttribute('d',v.d);element.setAttribute('stroke-width',v.width);onFrame(ms,v);};const cleanup=()=>{if(typeof document!=='undefined')document.removeEventListener('visibilitychange',hidden);};function stop(){if(done)return;done=true;cancelAnimationFrame(frame);cleanup();render(0);}function hidden(){if(document.hidden)stop();}function tick(now){if(done)return;if(reduced()||(typeof document!=='undefined'&&document.hidden)){stop();return;}if(start===null)start=now;const ms=Math.min(duration[id],(now-start)*speed);render(ms);if(ms<duration[id])frame=requestAnimationFrame(tick);else{done=true;cleanup();}}render(0);if(!reduced()&&(typeof document==='undefined'||!document.hidden)){if(typeof document!=='undefined')document.addEventListener('visibilitychange',hidden);frame=requestAnimationFrame(tick);}return stop;}
