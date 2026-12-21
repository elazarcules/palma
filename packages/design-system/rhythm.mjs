// Palma Celestial: original outline icon geometry, 24 x 24.
export const sunrise="M3 17H21 M6 20H18 M6 17A6 6 0 0 1 18 17 M12 3V7 M4 8L6 10 M20 8L18 10 M2 13H5 M19 13H22";
export const sun="M12 7A5 5 0 1 1 11.999 7Z M12 2V4 M12 20V22 M2 12H4 M20 12H22 M5 5L6.5 6.5 M17.5 17.5L19 19 M19 5L17.5 6.5 M6.5 17.5L5 19";
// A common lunar disc, with an elliptical terminator for crescent and gibbous phases.
const lunarRadius=9.5,terminatorRadius=5.2;
const disc="M12 2.5A9.5 9.5 0 1 1 12 21.5A9.5 9.5 0 1 1 12 2.5Z";
function lunarContour(waxing,phase){
 const sweep=waxing?1:0;
 const limb="M12 2.5A9.5 9.5 0 0 "+sweep+" 12 21.5";
 return limb+(phase==="quarter"?"L12 2.5": "A5.2 9.5 0 0 "+(phase==="crescent"?1-sweep:sweep)+" 12 2.5")+"Z";
}
export const moonPaths=Object.freeze([disc,lunarContour(true,"crescent"),lunarContour(true,"quarter"),lunarContour(true,"gibbous"),disc,lunarContour(false,"gibbous"),lunarContour(false,"quarter"),lunarContour(false,"crescent")]);
export const moonNames=Object.freeze(["מולד","סהר מתמלא","רבע ראשון","ירח מתמלא","ירח מלא","ירח מתמעט","רבע אחרון","סהר מתמעט"]);
// Approximate mean lunar age, for decorative UI only. Not an ephemeris.
// NASA phase catalog: new moon 2000-01-06 18:14 UTC; mean month 29.530588 days.
export function lunarPhase(date){const cycles=(date.getTime()-Date.UTC(2000,0,6,18,14))/(86400000*29.530588);return ((Math.round(cycles*8)%8)+8)%8;}
export function rhythm(date=new Date()){
 const h=date.getHours(),phase=lunarPhase(date);
 const period=h>=5&&h<11?"morning":h>=11&&h<17?"day":h>=17&&h<22?"evening":"night";
 const isMoon=period==="evening"||period==="night";
 return {period,phase,label:period==="evening"?"הערב":period==="night"?"הלילה":"היום",title:period==="evening"?"הערב שלך":period==="night"?"הלילה שלך":"היום שלך",path:isMoon?moonPaths[phase]:period==="morning"?sunrise:sun,dashed:isMoon&&phase===0};
}

// Reference-inspired fixed crater rings and small surface marks, not a lunar map.
// Details are selected by clearance and size rather than scaling a busy illustration.
const topography=Object.freeze([
 {cx:15.1,cy:8.1,r:1.25},{cx:9.2,cy:15.2,r:1.45},
 {cx:8.3,cy:8.5,r:1.05},{cx:16.1,cy:15.1,r:1.05},
 {cx:19.35,cy:12,r:.65},{cx:4.65,cy:12,r:.65}
].map(Object.freeze));
const surfaceDots=Object.freeze([
 {cx:11.3,cy:5.5,r:.55},{cx:12.8,cy:12,r:.55},
 {cx:18.7,cy:8.8,r:.55},{cx:18.7,cy:15.2,r:.55},
 {cx:5.3,cy:8.8,r:.55},{cx:5.3,cy:15.2,r:.55},
 {cx:17.2,cy:11.6,r:.55},{cx:6.7,cy:11.4,r:.55}
].map(Object.freeze));
export function illuminatedAt(phase,x,y){
 if(!Number.isInteger(phase)||phase<1||phase>7)return false;
 const dx=x-12,dy=y-12,rr=lunarRadius*lunarRadius;
 if(dx*dx+dy*dy>rr)return false;
 if(phase===4)return true;
 const u=phase<4?dx:-dx,edge=terminatorRadius*Math.sqrt(Math.max(0,1-dy*dy/rr));
 return phase===1||phase===7?u>=edge:phase===2||phase===6?u>=0:u>=-edge;
}
function fits(phase,mark,margin){
 const a=mark.r+margin;
 return [-a,0,a].every(dx=>[-a,0,a].every(dy=>illuminatedAt(phase,mark.cx+dx,mark.cy+dy)));
}
function separated(a,b){return Math.hypot(a.cx-b.cx,a.cy-b.cy)>=a.r+b.r+1.25;}
export function moonCraters(phase,size=24,variant="nav"){
 if(!Number.isInteger(phase)||phase<1||phase>7||!Number.isFinite(size)||size<20)return [];
 const max=variant==="display"?(size>=48?3:size>=24?2:1):1;
 return topography.filter(c=>fits(phase,c,1.15)).slice(0,max);
}
export function moonDots(phase,size=24,variant="nav"){
 if(variant!=="display"||!Number.isFinite(size)||size<24)return [];
 const rings=moonCraters(phase,size,variant),dots=[];
 for(const dot of surfaceDots){
  if(fits(phase,dot,.9)&&rings.every(r=>separated(dot,r))&&dots.every(d=>separated(dot,d)))dots.push(dot);
  if(dots.length>=(size>=48?3:2))break;
 }
 return dots;
}
export function drawCelestial(svg,state,{size=24,variant="nav"}={}){
 const ns="http://www.w3.org/2000/svg",doc=svg.ownerDocument;
 const isMoon=state.period==="evening"||state.period==="night";
 const path=doc.createElementNS(ns,"path");path.setAttribute("d",state.path);path.setAttribute("fill","none");
 if(isMoon){path.setAttribute("stroke-width","1.65");path.setAttribute("stroke-linejoin","round");path.setAttribute("stroke-linecap","round");}
 if(state.dashed)path.setAttribute("stroke-dasharray","2 3");
 svg.replaceChildren(path);svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
 if(!isMoon)return;
 for(const crater of moonCraters(state.phase,size,variant)){
  const ring=doc.createElementNS(ns,"circle");
  for(const [key,value] of Object.entries(crater))ring.setAttribute(key,String(value));
  ring.setAttribute("fill","none");ring.setAttribute("stroke-width","1.05");ring.setAttribute("data-crater","");svg.append(ring);
 }
 for(const dot of moonDots(state.phase,size,variant)){
  const mark=doc.createElementNS(ns,"path");
  mark.setAttribute("d",`M${dot.cx} ${dot.cy}h0.01`);
  mark.setAttribute("fill","none");mark.setAttribute("stroke-width",String(dot.r*2));mark.setAttribute("stroke-linecap","round");mark.setAttribute("data-lunar-dot","");svg.append(mark);
 }
}
