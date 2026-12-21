// Palma Celestial: original outline icon geometry, 24 x 24.
export const sunrise="M3 17H21 M6 20H18 M6 17A6 6 0 0 1 18 17 M12 3V7 M4 8L6 10 M20 8L18 10 M2 13H5 M19 13H22";
export const sun="M12 7A5 5 0 1 1 11.999 7Z M12 2V4 M12 20V22 M2 12H4 M20 12H22 M5 5L6.5 6.5 M17.5 17.5L19 19 M19 5L17.5 6.5 M6.5 17.5L5 19";
// Exact geometry and stroke widths from lucide-moon-phases.zip, icons 1–7.
// Each tuple is either ["p",d,strokeWidth] or ["c",cx,cy,r,strokeWidth].
// Phase 0 is Palma's existing dashed new-moon fallback, absent from the ZIP.
const disc="M12 2.5A9.5 9.5 0 1 1 12 21.5A9.5 9.5 0 1 1 12 2.5Z";
const p=(d,w=2)=>Object.freeze(["p",d,w]);
const c=(x,y,r,w=2)=>Object.freeze(["c",x,y,r,w]);
export const moonArtwork=Object.freeze([
 [p(disc)],
 [
  p("M 4.73 3.94 A 9.50 9.50 0 1 1 4.73 20.06 A 8.29 8.29 0 1 0 4.73 3.94 Z"),
  c(16.70,15.10,.72,1.25),p("M 17.50 11.70 h 0.01",1.4),p("M 16.50 8.30 h 0.01",1.4)
 ],
 [
  p("M 4.88 3.77 A 9.50 9.50 0 1 1 4.88 20.23 A 8.34 8.34 0 0 0 4.88 3.77 Z"),
  c(15.50,8.10,.95,1.35),c(16.30,14.80,1.05,1.35),p("M 17.10 11.40 h 0.01",1.4),
  p("M 13.80 17.05 L 13.80 16.35",1),p("M 14.28 17.33 L 14.88 16.98",1),
  p("M 14.28 17.88 L 14.88 18.23",1),p("M 13.80 18.15 L 13.80 18.85",1),
  p("M 13.32 17.88 L 12.72 18.23",1),p("M 13.32 17.33 L 12.72 16.98",1),
  p("M 13.80 17.60 h 0.01",1.15)
 ],
 [
  p("M 5.02 3.61 A 9.50 9.50 0 1 1 5.02 20.39 A 13.03 13.03 0 0 0 5.02 3.61 Z"),
  c(15.50,8.10,1.20,1.4),c(16.20,14.90,1,1.4),
  p("M 12.80 6.20 h 0.01",1.4),p("M 14.10 12.00 h 0.01",1.4),
  p("M 12.70 16.38 L 12.70 15.35",1.15),p("M 13.32 16.74 L 14.22 16.23",1.15),
  p("M 13.32 17.46 L 14.22 17.98",1.15),p("M 12.70 17.82 L 12.70 18.85",1.15),
  p("M 12.08 17.46 L 11.18 17.98",1.15),p("M 12.08 16.74 L 11.18 16.23",1.15),
  p("M 12.70 17.10 h 0.01",1.30)
 ],
 [
  c(12,12,9.5),c(9.20,15.20,1.65,1.45),c(14.70,7.80,1.20,1.45),
  c(6.70,11.40,.80,1.35),c(17.30,11.10,.72,1.35),p("M 11.30 5.50 h 0.01",1.45),
  p("M 14.60 15.72 L 14.60 14.62",1.15),p("M 15.28 16.11 L 16.23 15.56",1.15),
  p("M 15.28 16.89 L 16.23 17.44",1.15),p("M 14.60 17.28 L 14.60 18.38",1.15),
  p("M 13.92 16.89 L 12.97 17.44",1.15),p("M 13.92 16.11 L 12.97 15.56",1.15),
  p("M 14.60 16.50 h 0.01",1.30)
 ],
 [
  p("M 18.98 3.61 A 9.50 9.50 0 1 0 18.98 20.39 A 13.03 13.03 0 0 1 18.98 3.61 Z"),
  c(8.50,8.10,1.20,1.4),c(7.80,14.90,1,1.4),
  p("M 11.20 6.20 h 0.01",1.4),p("M 9.90 12.00 h 0.01",1.4),
  p("M 11.30 16.38 L 11.30 15.35",1.15),p("M 11.92 16.74 L 12.82 16.23",1.15),
  p("M 11.92 17.46 L 12.82 17.98",1.15),p("M 11.30 17.82 L 11.30 18.85",1.15),
  p("M 10.68 17.46 L 9.78 17.98",1.15),p("M 10.68 16.74 L 9.78 16.23",1.15),
  p("M 11.30 17.10 h 0.01",1.30)
 ],
 [
  p("M 19.12 3.77 A 9.50 9.50 0 1 0 19.12 20.23 A 8.34 8.34 0 0 1 19.12 3.77 Z"),
  c(8.50,8.10,.95,1.35),c(7.70,14.80,1.05,1.35),p("M 6.90 11.40 h 0.01",1.4),
  p("M 10.20 17.05 L 10.20 16.35",1),p("M 10.68 17.33 L 11.28 16.98",1),
  p("M 10.68 17.88 L 11.28 18.23",1),p("M 10.20 18.15 L 10.20 18.85",1),
  p("M 9.72 17.88 L 9.12 18.23",1),p("M 9.72 17.33 L 9.12 16.98",1),
  p("M 10.20 17.60 h 0.01",1.15)
 ],
 [
  p("M 19.27 3.94 A 9.50 9.50 0 1 0 19.27 20.06 A 8.29 8.29 0 1 1 19.27 3.94 Z"),
  c(7.30,15.10,.72,1.25),p("M 6.50 11.70 h 0.01",1.4),p("M 7.50 8.30 h 0.01",1.4)
 ]
].map(Object.freeze));
export const moonPaths=Object.freeze(moonArtwork.map(a=>a[0][0]==="p"?a[0][1]:disc));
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

// The source's seven stylized silhouettes map in sequence to phases 1–7.
// Render all source marks at existing home and nav sizes; no synthetic geometry.
export function drawCelestial(svg,state,{size=24,variant="nav"}={}){
 const ns="http://www.w3.org/2000/svg",doc=svg.ownerDocument;
 const lunar=state.period==="evening"||state.period==="night";
 const make=tuple=>{
  const node=doc.createElementNS(ns,tuple[0]==="p"?"path":"circle");
  const attrs=tuple[0]==="p"?{d:tuple[1],"stroke-width":tuple[2]}:{cx:tuple[1],cy:tuple[2],r:tuple[3],"stroke-width":tuple[4]};
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  node.setAttribute("fill","none");node.setAttribute("stroke-linecap","round");node.setAttribute("stroke-linejoin","round");
  return node;
 };
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
 if(lunar){
  const artwork=moonArtwork[state.phase]||moonArtwork[0];
  const nodes=(size<20?artwork.slice(0,1):artwork).map(make);
  if(state.dashed)nodes[0].setAttribute("stroke-dasharray","2 3");
  svg.replaceChildren(...nodes);
 }else{
  const path=doc.createElementNS(ns,"path");path.setAttribute("d",state.path);path.setAttribute("fill","none");svg.replaceChildren(path);
 }
}
