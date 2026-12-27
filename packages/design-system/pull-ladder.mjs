// Pull Ladder: no side effect before touch release; full reload is a separate confirmation.
export const pullThresholds=Object.freeze([96,184,320]);
export function pullStage(distance,prior=0,{home=false}={}){
 if(!Number.isFinite(distance)||distance<=0)return 0;
 let n=prior;
 while(n<3&&distance>=pullThresholds[n])n++;
 while(n>0&&distance<pullThresholds[n-1]-12)n--;
 return n;
}
// CSS-pixel travel, not pressure sensing. Beyond each detent the visual surface yields less.
export function pullOffset(d){d=Math.max(0,Number.isFinite(d)?d:0);return Math.min(100,Math.min(d,96)*.48+Math.min(Math.max(d-96,0),88)*.24+Math.max(0,d-184)*.10);}
export function pullProgress(d,stage,home=false){const [a,b,c]=pullThresholds;const lo=stage===0?0:stage===1||home&&stage===2?a:stage===2?b:c,hi=stage===0?a:stage===1||home&&stage===2?(home?c:b):c;return stage===3?1:Math.max(0,Math.min(1,(d-lo)/(hi-lo)));}
export function pullAction(stage){return stage===1?"refresh":stage===2?"home":stage===3?"deep":null;}
export function bindPullLadder({doc=document,canStart,home=()=>false,onPreview,onThreshold,onAction}){
 let g=null;const win=doc.defaultView,root=doc.documentElement;
 const ignore="button,a,input,textarea,select,label,[contenteditable],dialog,[role=dialog],#adaptive-dock,#mobile-nav,#desktop-nav,.workspace-name,.time-picker,[data-pull-ignore]";
 function reset(action=null){if(!g)return;g=null;onPreview(null,{action:typeof action==="string"?action:null});}
 function start(e){
  reset();if(e.touches.length!==1||!canStart()||win.scrollY>1||e.target.closest?.(ignore))return;
  // Nested scrollable surfaces keep native scrolling.
  for(let t=e.target;t&&t!==doc.body;t=t.parentElement){const s=win.getComputedStyle(t);if(/auto|scroll/.test(s.overflowY)&&t.scrollHeight>t.clientHeight+1)return;}
  const t=e.touches[0];g={id:t.identifier,x:t.clientX,y:t.clientY,stage:0,claimed:false,home:home()};
 }
 function move(e){
  if(!g)return;if(e.touches.length!==1||!canStart()||win.scrollY>1){reset();return;}
  const t=[...e.touches].find(t=>t.identifier===g.id);if(!t){reset();return;}
  const x=t.clientX-g.x,y=t.clientY-g.y;
  if(!g.claimed){if(Math.abs(x)>10&&Math.abs(x)>=Math.abs(y)*.8||y<-8){reset();return;}if(y<10)return;if(!e.cancelable){reset();return;}g.claimed=true;}
  if(!e.cancelable){reset();return;}e.preventDefault();
  const d=Math.max(0,y);const next=pullStage(d,g.stage,{home:g.home});
  if(next!==g.stage&&next>0)onThreshold(next);
  g.stage=next;onPreview({stage:next,distance:d,home:g.home});
 }
 function end(e){if(!g)return;const action=g.claimed&&canStart()&&e.touches.length===0?pullAction(g.home&&g.stage===2?1:g.stage):null;reset(action);if(action)onAction(action);}
 doc.addEventListener("touchstart",start,{passive:true});doc.addEventListener("touchmove",move,{passive:false});doc.addEventListener("touchend",end,{passive:true});doc.addEventListener("touchcancel",reset,{passive:true});doc.addEventListener("visibilitychange",reset);win.addEventListener("resize",reset);
 const viewportChange=()=>{const scale=win.visualViewport?.scale;if(Number.isFinite(scale)&&Math.abs(scale-1)>.02)reset();};
 win.visualViewport?.addEventListener("resize",viewportChange);
 return ()=>{reset();doc.removeEventListener("touchstart",start);doc.removeEventListener("touchmove",move);doc.removeEventListener("touchend",end);doc.removeEventListener("touchcancel",reset);doc.removeEventListener("visibilitychange",reset);win.removeEventListener("resize",reset);win.visualViewport?.removeEventListener("resize",viewportChange);};
}
