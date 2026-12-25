import assert from 'node:assert/strict';
import {MARK,GESTURES,registry,pose,duration,peakTime} from '../packages/design-system/gestures-44.mjs';
import {GESTURES as old,pose as oldPose} from '../packages/design-system/gestures-43.mjs';
assert.equal(GESTURES.length,60);assert.equal(new Set(GESTURES.map(g=>g[0])).size,60);assert.equal(Object.values(registry).filter(r=>r.priority==='A').length,24);
let samples=0,legacy=0;const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-7;
for(const [id] of GESTURES){for(const t of [0,duration[id],-10,duration[id]+10]){const p=pose(id,t);assert.equal(p.d,MARK);assert.equal(p.width,3.6);}
 for(let j=0;j<=240;j++){const t=duration[id]*j/240,v=pose(id,t);samples++;assert(!/NaN|Infinity/.test(v.d));assert(v.width>0&&v.width<=3.6);for(const chain of v.chains){for(let i=0;i<chain.length;i++){if(i)assert(eq(chain[i-1][3],chain[i][0]),id);for(const [x,y] of chain[i])assert(Number.isFinite(x)&&Number.isFinite(y)&&x>=-16&&x<=48&&y>=-16&&y<=48,`${id}: ${x},${y}`);}}if(registry[id].status==='4.3'){assert.deepEqual(v,oldPose(id,t));legacy++;}}
 assert.notEqual(pose(id,peakTime[id]).d,MARK);assert.equal(pose(id,peakTime[id]).chains.length,registry[id].hands*5);
}
const h=pose('high-five',peakTime['high-five']),tip=c=>c.at(-1)[3];assert(Math.hypot(...tip(h.chains[0]).map((n,i)=>n-tip(h.chains[5])[i]))<h.width);assert.notEqual(pose('high-five',duration['high-five']*.34).d,h.d);
assert.notEqual(pose('search',duration.search*.42).d,pose('search',duration.search*.68).d);
assert.throws(()=>pose('bogus',0));assert.throws(()=>pose('search',NaN));console.log(`${samples} sampled frames; ${legacy} unchanged legacy frames; 60 unique IDs; 24 priority A; high-five tip contact and search motion checks passed.`);
