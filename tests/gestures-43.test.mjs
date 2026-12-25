import assert from 'node:assert/strict';
import {MARK,GESTURES,pose,duration,peakTime} from '../packages/design-system/gestures-43.mjs';
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7;
let samples=0;
assert.equal(GESTURES.length,15);
for(const [id] of GESTURES){
 for(const t of [0,duration[id],-10,duration[id]+10]){const p=pose(id,t);assert.equal(p.d,MARK);assert.equal(p.width,3.6);}
 for(let j=0;j<=360;j++){
  const v=pose(id,duration[id]*j/360);samples++;
  assert(!/NaN|Infinity/.test(v.d)); assert(v.width>0&&v.width<=3.6);
  for(const chain of v.chains){for(let i=0;i<chain.length;i++){if(i)assert(eq(chain[i-1][3],chain[i][0]));for(const [x,y] of chain[i])assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=-12&&x<=44&&y>=-12&&y<=44);}}
 }
 const p=pose(id,peakTime[id]);assert.notEqual(p.d,MARK);assert.equal(p.chains.length,['thanks','heart','clap','handshake'].includes(id)?10:5);
}
const tip=c=>c.at(-1)[3],start=c=>c[0][0];
for(const k of ['raised','wave']){const c=pose(k,peakTime[k]).chains;for(let i=1;i<=3;i++)assert(eq(c[0][7][3],start(c[i])));assert(eq(c[0][3][3],start(c[4])));for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)assert(Math.hypot(...tip(c[i]).map((n,d)=>n-tip(c[j])[d]))>3.6);}
const h=pose('heart',peakTime.heart).chains;assert(eq(start(h[0]),start(h[5])));assert(eq(tip(h[0]),tip(h[5])));
const t=pose('thanks',peakTime.thanks);assert(t.chains[0].at(-1)[3][1]<t.chains[0][0][0][1]);assert(Math.hypot(...tip(t.chains[0]).map((n,i)=>n-tip(t.chains[5])[i]))<=t.width+0.001);
const c=pose('clap',peakTime.clap);assert.notEqual(c.d,t.d); assert.notEqual(pose('clap',duration.clap*.44).d,pose('clap',duration.clap*.53).d);
const l=pose('left',peakTime.left).chains,r=pose('right',peakTime.right).chains;for(let i=0;i<l.length;i++)for(let j=0;j<l[i].length;j++)for(let k=0;k<4;k++){assert(Math.abs(l[i][j][k][0]+r[i][j][k][0]-32)<1e-7);assert(Math.abs(l[i][j][k][1]-r[i][j][k][1])<1e-7);}
assert.throws(()=>pose('bogus',0));assert.throws(()=>pose('wave',NaN));
let outlineSamples=0;
for(const id of ['wave','raised']){for(let j=0;j<=360;j++){const v=pose(id,duration[id]*j/360,{palmStyle:'outline'});outlineSamples++;assert(!/NaN|Infinity/.test(v.d));for(const chain of v.chains){for(let i=0;i<chain.length;i++){if(i)assert(eq(chain[i-1][3],chain[i][0]));for(const [x,y] of chain[i])assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=-12&&x<=44&&y>=-12&&y<=44);}}}assert.equal(pose(id,0,{palmStyle:'outline'}).d,MARK);assert.equal(pose(id,duration[id],{palmStyle:'outline'}).d,MARK);assert.notEqual(pose(id,peakTime[id],{palmStyle:'outline'}).d,pose(id,peakTime[id]).d);}
console.log('Outline variants: '+outlineSamples+' samples passed.');
console.log(GESTURES.length+' gestures, '+samples+' sampled poses: finite/bounds/chain continuity, exact rest, open-hand pivots and tip spacing, heart and prayer contacts, directional mirroring and clap motion passed.');
