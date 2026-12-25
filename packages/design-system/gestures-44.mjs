import {MARK, GESTURES as previous, duration as oldDuration, peakTime as oldPeak, pose as previousPose} from './gestures-43.mjs';
import {hands,additions} from './gesture-expansion.mjs';
export {MARK};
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
const zero=q=>norm([line(q,q)]);
const restPair=[...rest.slice(0,2),zero([16,12]),zero([16,15]),rest[4],rest[0],zero([16,12]),rest[2],rest[3],zero([16,15])];
const sideOpen=shift(['M17 42C17 33 13 28 13 23C13 15 16 9 19 4','M13 23C8 20 7 14 8 9','M13 23C11 15 12 8 14 3','M13 23C18 17 20 12 22 9','M15 32C9 31 4 25 3 21']);
const pair=(left)=>[...left,...mirror(left)];
const fmt=n=>Math.abs(n)<.00005?'0':(+n.toFixed(4)).toString(), xy=q=>q.map(fmt).join(' '), path=cs=>'M'+xy(cs[0][0])+cs.map(c=>'C'+c.slice(1).map(xy).join(' ')).join('');
const blend=(a,b,t)=>a.map((cs,i)=>cs.map((c,j)=>c.map((q,k)=>L(q,b[i][j][k],t))));
const warp=(paths,angle,flex=0)=>map(paths,([x,y])=>{const h=clamp((28-y)/15),a=angle*ease(h),dx=x-16,dy=y-23;return [16+dx*Math.cos(a)-dy*Math.sin(a)+flex*h*h,23+dx*Math.sin(a)+dy*Math.cos(a)];});
const scale=(paths,n,cx=16,cy=22)=>map(paths,([x,y])=>[cx+(x-cx)*n,cy+(y-cy)*n]);

export const GESTURES=[...previous,...additions.map(([id,label,,,,ms])=>[id,label,'',ms])];
export const families={social:'קבלת פנים ונימוסים',guide:'הכוונה וניווט',feedback:'משוב ואישור',team:'שיתוף פעולה',emotion:'רגש והתאוששות',dance:'מחול ותנועה',original:'ספריית 4.3'};
export const registry=Object.fromEntries([...previous.map(([id,label,emoji,ms])=>[id,{id,label,family:'original',ms,status:'4.3',hands:['thanks','heart','handshake','clap'].includes(id)?2:1,priority:'',risk:''}]),...additions.map(([id,label,family,shape,action,ms,hands,priority,risk])=>[id,{id,label,family,shape,action,ms,hands,priority,risk,status:'draft'}])]);
export const duration=Object.fromEntries(GESTURES.map(([id,,,ms])=>[id,ms]));
export const peakTime={...oldPeak,...Object.fromEntries(additions.map(([id,,,,,ms])=>[id,Math.round(ms*.56)]))};
const shapes=Object.fromEntries(Object.entries(hands).map(([k,v])=>[k,shift(v)]));
const paired=(a,b)=>[...a,...b];
const move=(p,x,y)=>map(p,([a,b])=>[a+x,b+y]);
const local=(p,a=0,s=1,x=0,y=0)=>move(scale(rot(p,a,16,16),s,16,16),x,y);
const side=(p,a=0,x=9,y=0)=>local(p,a,.60,-x,y);
const pairPose=(p,a,x,y)=>{const l=side(p,a,x,y);return paired(l,mirror(l));};
const rawHigh=from(hands.high);
const high=map(rawHigh,([x,y])=>[16+(x-24)*.82,y-8]);
const pairHigh=paired(high,move(mirror(high),0,-1.2));
const peak=(r)=>{const p=shapes[r.shape];switch(r.action){
 case 'soft':return local(p,-.16,.86,0,1);
 case 'grand':return local(p,.14,1.02,0,-1);
 case 'farewell':return local(p,.27,.90,1,1);
 case 'welcome':return local(p,-.30,.94,0,0);
 case 'present':return local(p,.04,1,0,0);
 case 'inward':return local(p,-.58,.90,-1,0);
 case 'bow':return warp(local(p,.20,.90,0,1),.20,2);
 case 'raise':return local(p,-.12,.83,0,-1);
 case 'down':return rot(p,Math.PI,16,16);
 case 'reveal':return local(p,.56,.87,2,0);
 case 'tap':return local(p,.22,.94,1,0);
 case 'retry':return local(p,-.42,.86,0,1);
 case 'relief':return local(shapes.offer,.08,.94,0,2);
 case 'concern':return local(p,-.22,.82,0,3);
 case 'apology':return local(p,-.52,.88,-1,2);
 case 'encourage':return local(p,-.18,.95,0,-2);
 case 'listen':return local(p,-.65,.92,0,0);
 case 'conduct':return local(p,.45,.94,0,0);
 case 'double-open':return pairPose(p,-.40,10,1);
 case 'frame':return pairPose(p,-.82,10,-1);
 case 'expand':return pairPose(p,-.45,13,0);
 case 'gather':return pairPose(p,.50,8,2);
 case 'celebrate':return pairPose(p,-.24,9,-4);
 case 'highfive':return pairHigh;
 case 'bump':return pairPose(p,.88,8,1);
 case 'pass':return paired(local(shapes.curl,1.5,.56,-8,-8),local(shapes.offer,.05,.65,8,7));
 case 'receive':return pairPose(p,-.40,8,4);
 case 'link':return pairPose(p,.50,7,0);
 case 'build':return paired(local(shapes.cover,.55,.62,-5,-7),local(shapes.offer,.03,.71,4,8));
 case 'shield':return pairPose(p,.15,9,-2);
 case 'support':return paired(local(shapes.cup,-.25,.59,5,-7),local(p,.05,.78,-3,8));
 case 'shrug':return pairPose(p,-.28,10,-1);
 case 'settle':return pairPose(p,-.18,9,5);
 case 'bloom':return pairPose(p,-.38,7,-1);
 case 'bud':return pairPose(p,.30,6,1);
 case 'wings':return pairPose(p,-1.10,10,1);
 case 'balance':return paired(side(p,-.45,9,-3),mirror(side(p,-.45,9,3)));
 default:return p;}};
const targets=Object.fromEntries(additions.map(([id])=>[id,peak(registry[id])]));
// Shared motion action: each hand transforms coherently. A small secondary wave affects entire curves, not loose tips.
function act(r,g,t,k){const e=r.action,u=clamp((t-.30)/.44),w=Math.sin(Math.PI*u),v=Math.sin(u*Math.PI*2),twice=Math.sin(u*Math.PI*4);let a=0,x=0,y=0,z=1,spread=0,offset=0;
 switch(e){
 case 'soft':a=.13*twice*w;break;case 'grand':a=.35*twice*w;z=1+.06*w;break;case 'farewell':a=.24*v*w;x=2*w;break;
 case 'welcome':a=-.24*v*w;y=-2*w;break;case 'present':x=2*w;y=-1.6*w;break;case 'inward':x=-2*w;a=.13*w;break;case 'bow':a=.26*w;y=2*w;break;case 'raise':y=-2*w;break;
 case 'down':y=1.3*w;break;case 'beckon':a=.25*twice*w;break;case 'reveal':x=5*v*w;a=.14*v*w;break;case 'tap':y=2.5*Math.exp(-(((u-.55)/.11)**2));break;
 case 'brake':y=-1.3*w;a=-.08*w;break;case 'retry':a=.35*v*w;x=2*v*w;y=-2*w;break;case 'relief':z=1-.06*w;y=2*w;break;case 'snap':a=.18*twice*w;break;
 case 'celebrate':y=-2*w;spread=1.6*w;z=1+.04*w;break;case 'double-open':spread=2*w;break;case 'frame':spread=1.5*w;break;case 'expand':spread=3*w;break;case 'gather':spread=-2*w;break;
 case 'highfive':spread=5*(1-Math.exp(-(((u-.59)/.19)**2)));break;case 'bump':spread=2*(1-w);break;case 'pass':offset=3*v*w;break;case 'receive':spread=-1.6*w;y=-1*w;break;case 'link':spread=1.8*(1-w);break;case 'build':offset=2*v*w;break;case 'shield':spread=-1*w;y=-1*w;break;case 'support':y=-2*w;offset=1*w;break;
 case 'search':a=.27*v*w;x=4*v*w;break;case 'shrug':y=-3*w;spread=1*w;break;case 'concern':a=.09*v*w;break;case 'apology':a=.16*w;y=2*w;break;case 'encourage':y=-3*w;break;case 'settle':y=3*w;break;case 'listen':a=.15*v*w;break;
 case 'bloom':spread=2*w;z=1+.04*w;break;case 'bud':spread=-1.5*w;break;case 'wings':spread=3*w;a=.10*v*w;break;case 'conduct':a=.30*twice*w;y=2*v*w;break;case 'balance':offset=3*v*w;break;case 'ripple':return warp(g,.15*v*w,1.7*twice*w);
 }
 if(r.hands===1)return local(g,a*k,1+(z-1)*k,x*k,y*k);
 return paired(local(g.slice(0,5),a*k,1+(z-1)*k,(x-spread)*k,(y+offset)*k),local(g.slice(5),-a*k,1+(z-1)*k,(x+spread)*k,(y-offset)*k));}
export function pose(id,ms,opts={}){if(!Object.hasOwn(registry,id)||!Number.isFinite(ms))throw Error('Invalid gesture/time');if(Object.hasOwn(oldDuration,id))return previousPose(id,ms,opts);const r=registry[id],t=clamp(ms/r.ms);if(t<=.055||t>=.965)return {d:MARK,width:3.6,rest:true,chains:rest};
 const enter=out(clamp((t-.055)/.27)),exit=ease(clamp((.965-t)/.23)),k=Math.min(enter,exit);let target=targets[id];
 if(r.action==='relief'||r.action==='beckon'||r.action==='snap'){const q=ease(clamp((t-.22)/.23));target=blend(shapes[r.action==='relief'?'fist':'curl'],target,q);}
 if(r.hands===2){const f=ease(clamp((t-.18)/.20))*ease(clamp((.91-t)/.19));target=blend(pair(sideOpen),target,f);}
 target=act(r,target,t,k);const g=blend(r.hands===2?restPair:rest,target,k),width=r.hands===2?mix(3.6,2.65,k):3.6;
 return {d:g.map(path).join(' '),width,rest:false,chains:g};}
