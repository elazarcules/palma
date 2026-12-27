import test from "node:test";
import assert from "node:assert/strict";
import {createSense,patterns,experiencePreferences,createWebTone} from "./sense.mjs";
import {createRewind,createGrace,ACTIONS} from "./rewind.mjs";
test("all haptic patterns bounded and immutable",()=>{for(const p of Object.values(patterns)){assert.ok(Object.isFrozen(p));assert.ok(p.every(n=>Number.isInteger(n)&&n>=0));assert.ok(p.reduce((a,b)=>a+b,0)<=200);}});
test("simple experience defaults and legacy migration preserve opt-outs",()=>{
 assert.deepEqual(experiencePreferences(),{haptics:true,sound:false,respectSilent:true,grace:false,seconds:5,manual:false});
 assert.equal(experiencePreferences({profile:"off"}).haptics,false);
 assert.equal(experiencePreferences({profile:"tactile",court:true}).haptics,false);
 assert.equal(experiencePreferences({haptics:true,court:true}).haptics,true);
 assert.equal(experiencePreferences({grace:true,seconds:20}).seconds,20);
});
test("sense independent channels, full gesture library, system overrides, verification and rate limits",()=>{
 let calls=[],tones=[],time=0,visible=true,state={},stops=0;
 const s=createSense({vibrate:p=>{calls.push(p);return true},play:e=>{tones.push(e);return true},stopSound:()=>stops++,system:()=>state,now:()=>time,visible:()=>visible});
 assert.equal(s.emit("selection",{userInitiated:true}),false);
 s.configure({haptics:true,sound:false});
 assert.equal(s.emit("selection"),false);assert.equal(s.emit("success",{userInitiated:true}),false);
 assert.equal(s.emit("snap",{userInitiated:true}),true);
 assert.equal(s.emit("selection",{userInitiated:true}),false);
 time=120;assert.equal(s.emit("selection",{userInitiated:true}),true);
 assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),true);assert.equal(tones.length,0);
 s.configure({haptics:false,sound:true});time=300;
 assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),true);assert.deepEqual(tones,["success"]);assert.equal(calls.at(-1),0);
 state={silent:true};time=600;assert.equal(s.emit("error",{userInitiated:true}),false);
 s.configure({haptics:true,sound:true,respectSilent:false});state={silent:true,haptics:false,sound:false};
 assert.equal(s.emit("error",{userInitiated:true}),false);
 state={silent:true};assert.equal(s.emit("error",{userInitiated:true}),true);
 visible=false;time=900;assert.equal(s.emit("success",{userInitiated:true,confirmed:true}),false);
 assert.ok(stops>0);
 const unsupported=createSense({vibrate:()=>false,visible:()=>true});unsupported.configure({haptics:true});assert.equal(unsupported.emit("selection",{userInitiated:true}),false);
 assert.equal(createWebTone().play("success"),false);
});
test("scope-isolated undo/redo, failed inverse retained, new action clears redo",()=>{let data={a:{x:true,y:true},b:{x:true}};const h=createRewind({apply:(s,id,v)=>{if(data[s][id]===v)return false;data[s][id]=v;return true}});h.record("a","x");assert.equal(h.change("b","undo"),false);assert.equal(h.change("a","undo"),true);assert.equal(data.b.x,true);assert.equal(h.change("a","redo"),true);data.a.x=false;assert.equal(h.change("a","undo"),false);assert.equal(h.state("a").undo,1);data.a.x=true;assert.equal(h.change("a","undo"),true);h.record("a","y");assert.equal(h.state("a").redo,0);h.clear("a");assert.deepEqual(h.state("a"),{undo:0,redo:0});});
test("Grace is off by default and cannot be used for revocation",()=>{assert.equal(ACTIONS["task.complete"].defaultGraceMs,0);assert.equal(ACTIONS["share.revoke"].grace,false);});
test("Grace cancel, manual execution, guard, timeout and single flight",()=>{let callback=null,time=0,executed=0,valid=true;const g=createGrace({now:()=>time,schedule:(f)=>{callback=f;return 1},unschedule:()=>{callback=null}});const start=ms=>g.start({ms,guard:()=>valid,run:()=>executed++});assert.equal(start(1),false);assert.equal(start(5000),true);assert.equal(start(5000),false);time=1000;assert.equal(g.remaining(),4000);assert.equal(g.cancel(),true);assert.equal(callback,null);assert.equal(executed,0);assert.equal(start(null),true);assert.equal(g.remaining(),null);assert.equal(g.execute(),true);assert.equal(g.execute(),false);assert.equal(executed,1);assert.equal(start(3000),true);valid=false;callback();assert.equal(executed,1);valid=true;assert.equal(start(3000),true);callback();assert.equal(executed,2);});

test("P1 local entrance recipes remain bounded and immutable",async()=>{
 const {FLOW_RECIPES,motionEnter,cancelEnter}=await import("./flow.mjs");
 assert.ok(Object.isFrozen(FLOW_RECIPES));
 for(const recipe of Object.values(FLOW_RECIPES)){assert.ok(Object.isFrozen(recipe));assert.ok(recipe.ms<=360&&recipe.offset<=6);}
 const animations=[];
 const doc={hidden:false,documentElement:{dataset:{}},defaultView:{matchMedia:()=>({matches:false}),getComputedStyle:()=>({getPropertyValue:()=>""})}};
 const node={ownerDocument:doc,isConnected:true,closest:()=>null,getClientRects:()=>[{}],animate:(frames,timing)=>{const a={frames,timing,cancelled:false,addEventListener(){},cancel(){this.cancelled=true;}};animations.push(a);return a;}};
 const a=motionEnter(node,"surface");assert.equal(a.timing.duration,280);
 const b=motionEnter(node,"menu");assert.equal(a.cancelled,true);assert.equal(b.timing.duration,180);cancelEnter(node);assert.equal(b.cancelled,true);
 doc.documentElement.dataset.motion="reduce";assert.equal(motionEnter(node,"context"),null);
 doc.documentElement.dataset.motion="full";doc.hidden=true;assert.equal(motionEnter(node,"context"),null);
 assert.equal(animations.length,2);
});

test("contextual time: date validity, boundary overlap, buffers, unknown and source preservation",async()=>{
 const {civilDate,minuteOfDay,overlaps,evaluateDraft,monthDays,shiftMonth,DEMO_CONTEXT}=await import("./time-context.mjs");
 assert.ok(civilDate("2028-02-29"));assert.equal(civilDate("2027-02-29"),null);assert.equal(civilDate("0000-01-01"),null);
 assert.equal(minuteOfDay("24:00"),null);assert.equal(overlaps({start:0,end:10},{start:10,end:20}),false);
 const base={purpose:"appointment",date:"2027-01-13",time:"10:00",duration:45};
 const assess=(patch={})=>evaluateDraft({...base,...patch},DEMO_CONTEXT);
 assert.ok(assess().issues.some(x=>x.code==="conflict"));assert.ok(assess().alternatives.includes("11:00"));
 assert.equal(assess({time:"11:00"}).issues.length,0);assert.ok(assess({time:"11:00",bufferBefore:10}).issues.some(x=>x.code==="conflict"));
 assert.ok(assess({date:"2027-01-14",time:"13:00"}).issues.some(x=>x.code==="outside_hours"));
 assert.equal(assess({date:"2027-01-15"}).canPreview,false);
 assert.ok(assess({date:"2027-01-16"}).issues.some(x=>x.code==="unknown"));assert.equal(assess({date:"2027-01-16"}).alternatives.length,0);
 assert.ok(assess({date:"2027-02-01"}).issues.some(x=>x.code==="unknown"));
 const source=assess({purpose:"binding_deadline",date:"2027-01-15"});assert.equal(source.sourceDate,"2027-01-15");assert.equal(source.canPreview,true);assert.equal(source.occupancyChecked,false);
 assert.equal(assess({purpose:"factual_event",date:"2027-01-15"}).issues.length,0);
 assert.ok(assess({purpose:"work_target",date:"2027-01-17",linkedDeadline:"2027-01-14"}).issues.some(x=>x.code==="after_deadline"));
 assert.equal(assess({time:"23:45",duration:60}).canPreview,false);
 assert.equal(monthDays("2028-02-01").filter(Boolean).length,29);assert.equal(shiftMonth("2027-12-31",1),"2028-01-01");
});

test("Fluid route rhythm is bounded, directional and never delays content",async()=>{
 const {routeMotionPlan}=await import("./flow.mjs");
 assert.deepEqual(routeMotionPlan(0,1),[]);
 const a=routeMotionPlan(12,1),b=routeMotionPlan(4,-1);
 assert.equal(a.length,4);assert.deepEqual(a.map(x=>x.delay),[0,24,48,72]);
 assert.ok(a.every(x=>x.duration+x.delay<=320));
 assert.equal(a[0].x,-b[0].x);assert.equal(a[0].y,0);
 assert.ok(a.every(x=>Object.isFrozen(x)));
});
test("Fluid drag remains continuous, directional, reversible and bounded",async()=>{
 const {surfaceDrag}=await import("./flow.mjs");
 assert.equal(surfaceDrag(0,0,false).axis,"pending");
 assert.equal(surfaceDrag(20,8,false).axis,"cancel");
 assert.equal(surfaceDrag(0,20,false).offset,0);
 assert.ok(surfaceDrag(0,-50,false).offset<0);
 assert.ok(surfaceDrag(0,80,true).offset>surfaceDrag(0,40,true).offset);
 assert.equal(surfaceDrag(0,72,true).commit,true);
 assert.equal(surfaceDrag(0,71,true).commit,false);
 assert.equal(surfaceDrag(0,0,true).commit,false);
 assert.ok(surfaceDrag(0,500,true).offset<=140);
});

test("one surface registry covers all demo routes without viewport-dependent business logic",async()=>{
 const {surfaceProfile,SURFACE_ROUTES}=await import("./surface-system.mjs");
 assert.deepEqual(Object.keys(SURFACE_ROUTES).sort(),["today","inbox","matters","matter","docs","comparison","tasks","people","time","finance","tools","worktime","sheilta","history","help","create","settings"].sort());
 assert.equal(surfaceProfile("today"),"standard");assert.equal(surfaceProfile("matter"),"work");assert.equal(surfaceProfile("comparison"),"review");assert.equal(surfaceProfile("sheilta"),"work");
 assert.equal(surfaceProfile("comparison",{protected:true}),"protected");assert.equal(surfaceProfile("matter",{context:true}),"review");
 assert.equal(surfaceProfile("unrecognized"),"standard");assert.ok(Object.isFrozen(SURFACE_ROUTES));
});

test("Motion is optional: unsupported, throwing, protected, hidden and invalid geometry remain static",async()=>{
 const {animateVisual,motionEnter,morphSurface,cancelMotion}=await import("./flow.mjs");
 const doc={hidden:false,documentElement:{dataset:{protection:"normal"}},defaultView:{matchMedia:()=>({matches:false}),getComputedStyle:()=>({getPropertyValue:()=>""})}};
 const node={ownerDocument:doc,isConnected:true,closest:()=>null,getClientRects:()=>[{}],animate(){throw Error("unsupported");},getAnimations(){throw Error("unsupported enumeration");}};
 assert.equal(animateVisual(node,[{},{}],{duration:240}),null);assert.equal(motionEnter(node,"context"),null);assert.doesNotThrow(()=>cancelMotion(node));
 const rect={x:0,y:0,width:100,height:100};assert.equal(morphSurface(node,rect,rect),null);
 let count=0;node.animate=()=>{count++;return {addEventListener(){},cancel(){}};};
 assert.equal(morphSurface(node,{...rect,x:NaN},rect),null);assert.equal(morphSurface(node,{...rect,width:0},rect),null);
 doc.documentElement.dataset.protection="locked";assert.equal(motionEnter(node),null);assert.equal(animateVisual(node,[{},{}],{}),null);
 doc.documentElement.dataset.protection="normal";doc.hidden=true;assert.equal(animateVisual(node,[{},{}],{}),null);
 doc.hidden=false;doc.documentElement.dataset.motion="reduce";assert.equal(animateVisual(node,[{},{}],{}),null);
 doc.documentElement.dataset.motion="full";node.isConnected=false;assert.equal(animateVisual(node,[{},{}],{}),null);assert.equal(count,0);
 node.isConnected=true;assert.ok(animateVisual(node,[{},{}],{duration:180}));assert.equal(count,1);
 delete node.animate;assert.equal(animateVisual(node,[{},{}],{}),null);
});

test("Continuity geometry clips to the visible viewport and rejects invalid anchors",async()=>{
 const {visibleGeometry,CONTINUITY_RECIPES}=await import("./flow.mjs");
 assert.deepEqual(visibleGeometry({x:-20,y:30,width:100,height:90},80,100),{x:0,y:30,width:80,height:70});
 assert.equal(visibleGeometry({x:100,y:0,width:10,height:20},80,100),null);
 assert.equal(visibleGeometry({x:0,y:0,width:0,height:20},80,100),null);
 assert.equal(visibleGeometry({x:NaN,y:0,width:100,height:20},80,100),null);
 assert.equal(visibleGeometry(null,80,100),null);
 assert.equal(visibleGeometry({x:0,y:0,width:100,height:20},0,100),null);
 assert.ok(Object.values(CONTINUITY_RECIPES).every(x=>Object.isFrozen(x)&&x.duration<=280));
});

test("Continuity contour changes geometry and radius without scaling text or edges",async()=>{
 const {continuityFrames}=await import("./flow.mjs");
 const frames=continuityFrames({x:10,y:20,width:70,height:40,radius:25},{x:30,y:60,width:400,height:100,radius:12});
 assert.equal(frames[0].width,"70px");assert.equal(frames[0].borderRadius,"20px");assert.equal(frames[1].width,"400px");
 assert.equal(frames[1].height,"100px");assert.equal(frames[1].opacity,.95);assert.equal(frames[2].opacity,0);
 assert.ok(frames.every(f=>!Object.hasOwn(f,"transform")));
});
test("Nested return trail restores exact source, ignores same route and clears on scope changes",async()=>{
 const {createReturnTrail}=await import("./flow.mjs");
 const trail=createReturnTrail(),r=(page,matter=null,scope="personal",comparison=null)=>({scope,page,matter,comparison});
 const list=r("matters"),matter=r("matter","m1"),chat=r("sheilta","m1"),time=r("worktime");
 assert.equal(trail.navigate(list,matter,{key:"m1",scroll:120}),null);
 assert.equal(trail.navigate(matter,chat,{key:"matter-sheilta",scroll:45}),null);
 assert.deepEqual(trail.parent(chat),matter);assert.equal(trail.navigate(chat,chat),null);
 assert.equal(trail.navigate(chat,matter).key,"matter-sheilta");assert.deepEqual(trail.parent(matter),list);
 trail.navigate(matter,time,{key:"matter-time",scroll:60});assert.deepEqual(trail.parent(time),matter);
 assert.equal(trail.navigate(time,matter).scroll,60);assert.equal(trail.navigate(matter,list).scroll,120);
 assert.equal(trail.parent(list),null);
 trail.navigate(list,matter,{key:"m1",scroll:10});trail.navigate(matter,r("matter","m1","firm"),{key:"m1"});assert.equal(trail.parent(matter),null);
 trail.navigate(list,matter,{key:"m1"});trail.navigate(matter,r("inbox"));assert.equal(trail.parent(matter),null);
 trail.navigate(list,matter,{key:"m1"});trail.clear();assert.equal(trail.parent(matter),null);
});
test("Route choreography leaves the focused surface and reading surfaces still; anchored cue is exclusive",async()=>{
 const {choreographRoute}=await import("./flow.mjs");
 const doc={hidden:false,activeElement:null,documentElement:{dir:"rtl",dataset:{protection:"normal"}},defaultView:{matchMedia:()=>({matches:false})}};
 const calls=[],focused={};let readingRoute=false;
 function surface(name,{reading=false,containsFocus=false}={}){
  return {ownerDocument:doc,isConnected:true,matches:selector=>selector==="[data-section-kind=reading]"?reading:true,closest:()=>null,getClientRects:()=>[{}],contains:node=>containsFocus&&node===focused,animate:(frames,timing)=>{calls.push({name,frames,timing});return {cancel(){}};}};
 }
 const a=surface("heading"),b=surface("focused",{containsFocus:true}),c=surface("legal-text",{reading:true}),d=surface("queue");
 const root={...surface("root"),children:[a,b,c,d],closest:selector=>selector==="[data-route-family=reading]"&&readingRoute?{}:null};
 doc.activeElement=focused;
 assert.equal(choreographRoute(root).length,2);
 assert.deepEqual(calls.map(x=>x.name),["heading","queue"]);
 assert.ok(calls[0].frames[0].transform.includes("-10px"));
 calls.length=0;assert.deepEqual(choreographRoute(root,{anchor:a}),[]);assert.equal(calls.length,0);
 readingRoute=true;assert.deepEqual(choreographRoute(root),[]);assert.equal(calls.length,0);
 readingRoute=false;doc.documentElement.dataset.motion="reduce";assert.deepEqual(choreographRoute(root),[]);assert.equal(calls.length,0);
});
test("Surface gesture release uses latest coordinates, rejects horizontal motion and restores capture",async()=>{
 const {bindSurfaceDrag}=await import("./flow.mjs");
 function harness(open=false){
  const handlers=new Map(),global=new Map(),results=[],previews=[];let capture=null,allowed=true;
  const target=map=>({addEventListener:(name,fn)=>map.set(name,fn),removeEventListener:name=>map.delete(name)});
  const doc={...target(global),defaultView:target(global)};
  const handle={...target(handlers),ownerDocument:doc,setPointerCapture:id=>capture=id,hasPointerCapture:id=>capture===id,releasePointerCapture:()=>capture=null};
  const dispose=bindSurfaceDrag(handle,{isOpen:()=>open,allowed:()=>allowed,preview:(offset,armed)=>previews.push([offset,armed]),finish:(commit,offset)=>results.push([commit,offset])});
  const event=(name,x=0,y=0)=>handlers.get(name)({pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y});
  return {event,dispose,results,previews,disable:()=>allowed=false,get capture(){return capture;},handlers};
 }
 const a=harness();a.event("pointerdown",0,100);a.event("pointermove",0,85);a.event("pointerup",0,15);
 assert.equal(a.results[0][0],true);assert.equal(a.capture,null);a.dispose();assert.equal(a.handlers.size,0);
 const b=harness();b.event("pointerdown",0,100);b.event("pointermove",0,10);b.event("pointerup",0,95);assert.deepEqual(b.results,[[false,0]]);
 const c=harness();c.event("pointerdown",0,100);c.event("pointermove",30,98);c.event("pointerup",0,5);assert.deepEqual(c.results,[[false,0]]);
 const d=harness(true);d.event("pointerdown",0,10);d.event("pointerup",0,90);assert.equal(d.results[0][0],true);
 const e=harness();e.event("pointerdown",0,100);e.event("pointermove",0,10);e.disable();e.event("pointercancel");assert.equal(e.results[0][0],false);assert.equal(e.capture,null);
});


test("Device navigation preferences validate slots, preserve Tools and reorder shortcuts without private state",async()=>{
 const {navigationPreferences,replaceMobileSlot,moveNavigationItem}=await import("./navigation-preferences.mjs");
 const d=navigationPreferences();assert.deepEqual(d.mobile,["today","inbox","matters","people","tools"]);
 assert.deepEqual(navigationPreferences({mobile:["bad"],person:"secret"}),d);
 const malformed=navigationPreferences({mobile:["sheilta","sheilta","unknown","finance","docs","tasks","time"],shortcuts:["settings","settings","unknown"],tools:["welcome","history","welcome"]});
 assert.equal(malformed.mobile.length,5);assert.equal(new Set(malformed.mobile).size,5);assert.ok(malformed.mobile.includes("tools"));assert.equal(malformed.shortcuts.length,8);assert.equal(malformed.tools.length,10);
 const x=replaceMobileSlot(d,0,"sheilta");assert.deepEqual(x.mobile,["sheilta","inbox","matters","people","tools"]);
 assert.deepEqual(replaceMobileSlot(x,4,"finance"),x);
 const swapped=replaceMobileSlot(x,4,"sheilta");assert.deepEqual(swapped.mobile,["tools","inbox","matters","people","sheilta"]);
 assert.equal(moveNavigationItem(d,"shortcuts","finance",-1).shortcuts[1],"finance");
 assert.equal(moveNavigationItem(d,"tools","welcome",-1).tools[8],"welcome");
 assert.deepEqual(d,navigationPreferences());assert.deepEqual(Object.keys(navigationPreferences({query:"confidential"})).sort(),["mobile","shortcuts","tools"]);
});
test("preferences isolate users and devices, inherit defaults and reject private payloads",async()=>{
 const {createPreferenceScopes,browserDeviceId}=await import("./preference-scopes.mjs");
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const a=createPreferenceScopes({storage,actor:"alice",deviceId:"phone"}),b=createPreferenceScopes({storage,actor:"alice",deviceId:"desktop"}),other=createPreferenceScopes({storage,actor:"bob",deviceId:"phone"});
 a.save("theme","dark","account");assert.equal(b.read("theme"),"dark");assert.equal(other.read("theme"),"system");
 b.save("theme","light");assert.equal(a.read("theme"),"dark");assert.equal(b.read("theme"),"light");
 a.save("theme","system","account");assert.equal(b.read("theme"),"light");b.resetDevice("theme");assert.equal(b.read("theme"),"system");
 a.save("navigation",{mobile:["finance","docs","people","matters","tools"],query:"secret"},"account");assert.equal(b.read("navigation").mobile[0],"finance");
 assert.ok(!values.get("palma-preferences-v2:alice").includes("secret"));assert.notEqual(other.read("navigation").mobile[0],"finance");
 assert.equal(browserDeviceId(storage,()=>"device-one"),"device-one");assert.equal(browserDeviceId(storage,()=>"different"),"device-one");
 assert.throws(()=>a.save("documents",{}));assert.throws(()=>a.save("theme","dark","unknown"));
});
test("finance synthetic charges group once, close requests and isolate clients and workspaces",async()=>{
 const {createFinanceWorkspace,DOCUMENT_CHOICES}=await import("./finance-workspace.mjs");
 const data={people:[{id:"a",kind:"client"},{id:"b",kind:"client"}],matters:[{id:"ma",clientIds:["a"]},{id:"mb",clientIds:["b"]}]};
 const f=createFinanceWorkspace();assert.equal(DOCUMENT_CHOICES[0].label,"חשבונית מס/קבלה");assert.equal(f.preview("a",data,["c1","c5"],"request"),null);assert.equal(f.preview("a",data,["c1","c1"],"request"),null);assert.equal(f.preview("a",data,["c3"],"invoice"),null);
 assert.equal(f.transition("a",data,"c3","approved"),false);assert.equal(f.transition("a",data,"c3","review"),true);assert.equal(f.transition("a",data,"c3","approved"),true);
 const g=f.group("a",data,["c1","c2"],"request");assert.equal(g.amount,200000);assert.equal(f.group("a",data,["c1"],"invoice"),null);
 assert.equal(f.closeRequest("a",data,g.id),true);assert.equal(f.closeRequest("a",data,g.id),false);assert.equal(f.read("a",data).groups.find(x=>x.source===g.id).status,"simulated");assert.equal(f.read("b",data).charges[0].status,"approved");
 assert.equal(f.addExpense("a",data,{kind:"office",clientId:"a",amount:100}),null);
 assert.equal(f.addExpense("a",data,{kind:"client",clientId:"a",matterId:"mb",amount:100}),null);
 assert.ok(f.addExpense("a",data,{kind:"client",clientId:"a",matterId:"ma",amount:100}));
 assert.equal(f.addAccount("a",data,{kind:"bank",ownership:"private",clientId:"a"}),null);
 assert.equal(f.addAccount("a",data,{kind:"trust",ownership:"private",clientId:"foreign"}),null);
 const trust=f.addAccount("a",data,{kind:"trust",ownership:"private",clientId:"a"});assert.ok(trust);
 const entry=(accountId,clientId,direction,amount)=>f.recordAccountEntry("a",data,{accountId,clientId,direction,amount});
 assert.equal(entry(trust.id,"b","in",100),null);assert.ok(entry(trust.id,"a","in",100));assert.equal(entry(trust.id,"a","out",101),null);assert.ok(entry(trust.id,"a","out",100));
 assert.equal(entry("trust-general","b","out",100),null);assert.ok(entry("trust-general","b","in",100));assert.equal(entry("trust-general","b","out",101),null);
 assert.equal(entry("bank","a","in",100),null);assert.equal(f.read("b",data).expenses.length,0);
 f.reset("a");assert.equal(f.read("a",data).groups.length,0);
});

test("finance provenance, pending queue and correction preserve source records and scoped revisions",async()=>{
 const {createFinanceWorkspace,financeWorkQueue,financeProvenance}=await import("./finance-workspace.mjs");
 const data={people:[{id:"a",kind:"client"},{id:"b",kind:"client"}],matters:[{id:"ma",clientIds:["a"]},{id:"mb",clientIds:["b"]}]};
 const f=createFinanceWorkspace(),v=f.revision("a",data),other=f.revision("b",data);
 assert.deepEqual(financeWorkQueue(f.read("a",data)).map(r=>r.id),["c3","c4"]);
 assert.equal(financeWorkQueue(f.read("a",data),{clientId:"b"}).length,0);
 assert.equal(financeProvenance(f.read("a",data).charges[0]).origin,"נתון שהוכן מראש בדמו");
 assert.equal(financeProvenance({origin:"__proto__"}).origin,"מקור לא ידוע");
 assert.equal(f.transition("a",data,"c3","approved"),false);assert.equal(f.revision("a",data),v);
 assert.ok(f.transition("a",data,"c3","review"));assert.notEqual(f.revision("a",data),v);assert.equal(f.revision("b",data),other);
 const g=f.group("a",data,["c1","c2"],"request");assert.equal(financeProvenance(g).sourceCount,2);
 assert.equal(f.cancelRequest("b",data,g.id),false);assert.equal(f.cancelRequest("a",data,g.id),true);assert.equal(f.cancelRequest("a",data,g.id),false);assert.equal(f.closeRequest("a",data,g.id),false);
 let s=f.read("a",data);assert.equal(s.groups.find(x=>x.id===g.id).status,"cancelled");assert.deepEqual(s.groups.find(x=>x.id===g.id).ids,g.ids);assert.ok(s.charges.filter(c=>g.ids.includes(c.id)).every(c=>c.status==="approved"&&!c.groupId));
 const next=f.group("a",data,g.ids,"request");assert.notEqual(next.id,g.id);assert.ok(f.closeRequest("a",data,next.id));assert.equal(f.cancelRequest("a",data,next.id),false);
 s=f.read("a",data);const invoice=s.groups.find(x=>x.source===next.id);assert.equal(financeProvenance(invoice).source,next.id);assert.equal(f.cancelRequest("a",data,invoice.id),false);
 const e=f.addExpense("a",data,{kind:"client",clientId:"a",matterId:"ma",amount:100});const entry=f.recordAccountEntry("a",data,{accountId:"trust-general",clientId:"b",direction:"in",amount:100});
 const all=financeWorkQueue(f.read("a",data)),context=financeWorkQueue(f.read("a",data),{clientId:"a",matterId:"ma"});assert.ok(all.some(r=>r.id===entry.id));assert.ok(context.some(r=>r.id===e.id));assert.ok(!context.some(r=>r.kind==="account"));assert.equal(financeWorkQueue(f.read("a",data),{clientId:"b",matterId:"mb"}).length,0);
 const beforeReset=f.revision("a",data);f.reset("a");assert.notEqual(f.revision("a",data),beforeReset);assert.equal(f.read("a",data).groups.length,0);
});
