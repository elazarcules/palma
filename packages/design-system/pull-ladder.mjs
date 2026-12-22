// Pull Ladder: no side effect before touch release; full reload is a separate confirmation.
export const pullThresholds=Object.freeze([64,144,224]);
export function pullStage(distance,prior=0,{home=false}={}){
 if(!Number.isFinite(distance)||distance<=0)return 0;
 let n=prior;
 while(n<3&&distance>=pullThresholds[n])n++;
 while(n>0&&distance<pullThresholds[n-1]-12)n--;
 return n;
}
export function pullAction(stage){return stage===1?"refresh":stage===2?"home":stage===3?"reload":null;}
export function bindPullLadder({doc=document,canStart,home=()=>false,onPreview,onThreshold,onAction}){
 let g=null;const win=doc.defaultView,root=doc.documentElement;
 const ignore="button,a,input,textarea,select,label,[contenteditable],dialog,[role=dialog],#adaptive-dock,#mobile-nav,#desktop-nav,.workspace-name,.time-picker,[data-pull-ignore]";
 function reset(){if(!g)return;g=null;onPreview(null);}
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
 function end(e){if(!g)return;const action=g.claimed&&canStart()&&e.touches.length===0?pullAction(g.home&&g.stage===2?1:g.stage):null;reset();if(action)onAction(action);}
 doc.addEventListener("touchstart",start,{passive:true});doc.addEventListener("touchmove",move,{passive:false});doc.addEventListener("touchend",end,{passive:true});doc.addEventListener("touchcancel",reset,{passive:true});doc.addEventListener("visibilitychange",reset);win.addEventListener("resize",reset);
 return ()=>{reset();doc.removeEventListener("touchstart",start);doc.removeEventListener("touchmove",move);doc.removeEventListener("touchend",end);doc.removeEventListener("touchcancel",reset);doc.removeEventListener("visibilitychange",reset);win.removeEventListener("resize",reset);};
}
