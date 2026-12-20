// Synthetic privacy mosaic. No input content, layout measurement, DOM capture or text length.
export const MOSAIC_COLUMNS=24;
export const MOSAIC_ROWS=3;
export function mosaicCells(){
 const values=new Uint8Array(MOSAIC_COLUMNS*MOSAIC_ROWS);
 globalThis.crypto.getRandomValues(values);
 return Array.from(values,(n,i)=>({x:i%MOSAIC_COLUMNS,y:Math.floor(i/MOSAIC_COLUMNS),tone:n%3}));
}
export function createMosaic(doc){
 const svg=doc.createElementNS("http://www.w3.org/2000/svg","svg");
 svg.setAttribute("viewBox","0 0 144 18");svg.setAttribute("preserveAspectRatio","none");
 svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");svg.classList.add("privacy-mosaic");
 for(const c of mosaicCells()){
  const tile=doc.createElementNS(svg.namespaceURI,"rect");
  tile.setAttribute("x",String(c.x*6));tile.setAttribute("y",String(c.y*6));
  tile.setAttribute("width","6");tile.setAttribute("height","6");tile.setAttribute("class","privacy-tile-"+c.tone);
  svg.append(tile);
 }
 return svg;
}
