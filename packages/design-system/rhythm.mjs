// Palma Celestial: original outline icon geometry, 24 x 24.
export const sunrise="M3 17H21 M6 20H18 M6 17A6 6 0 0 1 18 17 M12 3V7 M4 8L6 10 M20 8L18 10 M2 13H5 M19 13H22";
export const sun="M12 7A5 5 0 1 1 11.999 7Z M12 2V4 M12 20V22 M2 12H4 M20 12H22 M5 5L6.5 6.5 M17.5 17.5L19 19 M19 5L17.5 6.5 M6.5 17.5L5 19";
export const moonPaths=Object.freeze(["M12 3A9 9 0 1 1 11.999 3Z","M12 3A9 9 0 0 1 12 21A5.5 9 0 0 0 12 3Z","M12 3A9 9 0 0 1 12 21Z","M12 3A9 9 0 0 1 12 21A5.5 9 0 0 1 12 3Z","M12 3A9 9 0 1 1 11.999 3Z","M12 3A9 9 0 0 0 12 21A5.5 9 0 0 0 12 3Z","M12 3A9 9 0 0 0 12 21Z","M12 3A9 9 0 0 0 12 21A5.5 9 0 0 1 12 3Z"]);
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

// Fixed stylized topography in the unrotated icon coordinate space, not a lunar map.
// Conservative containment: the entire crater plus outline clearance must fit.
const topography=Object.freeze([
 {cx:19.1,cy:12,r:.88},{cx:4.9,cy:13,r:.88},
 {cx:17.9,cy:8,r:.67},{cx:6.1,cy:8.5,r:.67},
 {cx:14.8,cy:15.8,r:1.1},{cx:10.4,cy:7.2,r:1.05},
 {cx:10.1,cy:16.5,r:.8}
].map(Object.freeze));
export function illuminatedAt(phase,x,y){
 const dx=x-12,dy=y-12;if(dx*dx+dy*dy>81||phase===0)return false;
 if(phase===4)return true;
 const u=phase<4?dx:-dx, edge=5.5*Math.sqrt(Math.max(0,1-dy*dy/81));
 return phase===1||phase===7?u>=edge:phase===2||phase===6?u>=0:u>=-edge;
}
export function moonCraters(phase,size=24,variant="nav"){
 if(!Number.isInteger(phase)||phase<1||phase>7||!Number.isFinite(size)||size<20)return [];
 const max=variant==="display"?(size>=48?3:size>=24?2:1):1;
 return topography.filter(c=>{
  // Bound by a square around the ring including both outline strokes.
  const a=c.r+.6;return [-a,0,a].every(dx=>[-a,0,a].every(dy=>illuminatedAt(phase,c.cx+dx,c.cy+dy)));
 }).slice(0,max);
}
export function drawCelestial(svg,state,{size=24,variant="nav"}={}){
 const ns="http://www.w3.org/2000/svg",doc=svg.ownerDocument;
 const path=doc.createElementNS(ns,"path");path.setAttribute("d",state.path);path.setAttribute("fill","none");
 if(state.dashed)path.setAttribute("stroke-dasharray","2 3");
 svg.replaceChildren(path);svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
 if(state.period!=="evening"&&state.period!=="night")return;
 for(const crater of moonCraters(state.phase,size,variant)){
  const ring=doc.createElementNS(ns,"circle");
  for(const [key,value] of Object.entries(crater))ring.setAttribute(key,String(value));
  ring.setAttribute("fill","none");ring.setAttribute("stroke-width","1.05");ring.setAttribute("data-crater","");svg.append(ring);
 }
}
