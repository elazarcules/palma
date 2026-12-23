// Explicit reading, no inference of comprehension, no original PDF claim.
export function splitAnchor(text,offset,anchor){
 if(typeof text!=="string"||!Number.isSafeInteger(offset)||offset<1||!anchor||typeof anchor.quote!=="string")return null;
 const chars=Array.from(text),start=anchor.start_char-offset,end=start+anchor.length;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>chars.length||chars.slice(start,end).join("")!==anchor.quote)return null;
 return {before:chars.slice(0,start).join(""),quote:chars.slice(start,end).join(""),after:chars.slice(end).join("")};
}
export function mountEvidenceReader({workspace,version,request,valid,anchor=null}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=(label,fn)=>{const b=el("button",label);b.type="button";b.addEventListener("click",fn);return b;};
 const root=el("section"),controls=el("div"),panel=el("div"),status=el("p");
 root.className="evidence-reader";controls.className="reader-controls";panel.className="reader-panel";
 root.setAttribute("aria-label","מציג טקסט מחולץ");status.setAttribute("role","status");
 let mode=anchor?"verify":"scan",block=anchor?.block??1,offset=anchor?Math.max(1,anchor.start_char-250):1,scanBlock=1,opened=false,busy=false,epoch=0,digest=null;
 const alive=()=>valid()&&root.isConnected;
 const toggle=button(anchor?"פתח מקור בהקשר הציטוט":"פתח מציג ראיות",()=>{
  if(!alive())return;
  if(opened){opened=false;epoch++;busy=false;panel.replaceChildren();controls.hidden=true;status.textContent="";toggle.textContent="המשך קריאה";toggle.setAttribute("aria-expanded","false");}
  else{opened=true;controls.hidden=false;toggle.textContent="סגור מציג ראיות";toggle.setAttribute("aria-expanded","true");void load();}
 });toggle.setAttribute("aria-expanded","false");
 function change(m){if(!opened||busy||!alive())return;mode=m;if(m==="verify"&&anchor){block=anchor.block;offset=Math.max(1,anchor.start_char-250);}void load();}
 const scan=button("Scan · אינדקס",()=>change("scan")),read=button("Read · קריאה",()=>change("read"));
 const verify=anchor?button("Verify · ציטוט",()=>change("verify")):null;
 controls.append(scan,read);if(verify)controls.append(verify);controls.hidden=true;
 function reflect(){scan.setAttribute("aria-pressed",String(mode==="scan"));read.setAttribute("aria-pressed",String(mode==="read"));if(verify)verify.setAttribute("aria-pressed",String(mode==="verify"));for(const b of controls.querySelectorAll("button"))b.disabled=busy;}
 function go(b,o=1){if(!alive()||busy)return;block=b;offset=o;mode="read";void load();}
 async function load(){
  if(!alive()||!opened||busy)return;busy=true;const token=++epoch;reflect();status.textContent="טוען מקטע";
  try{
   const scanMode=mode==="scan",wantedBlock=scanMode?scanBlock:block,wantedOffset=scanMode?1:offset;
   const r=await request({version,mode:scanMode?"scan":"read",block:wantedBlock,offset:wantedOffset});
   if(!alive()||!opened||token!==epoch)return;
   if(r?.schema!=="palma.reader.v1"||r.workspace!==workspace||r.version!==version||r.assurance!=="extracted_text_not_original"||r.mode!==(scanMode?"scan":"read")||! /^[a-f0-9]{64}$/.test(r.extraction_sha256)||(digest&&digest!==r.extraction_sha256))throw Error("reader binding");
   digest=r.extraction_sha256;panel.replaceChildren();
   if(scanMode){
    if(!Array.isArray(r.items)||r.items.length>25)throw Error("reader index");
    for(const x of r.items){
     const label="מקטע "+x.block+(x.page?" · עמוד "+x.page:x.paragraph?" · פסקה "+x.paragraph:"")+(Number.isInteger(x.characters)?" · "+x.characters+" תווים":" · לא זמין");
     const b=button(label,()=>go(x.block));b.disabled=!Number.isInteger(x.characters);panel.append(b);
    }
    if(scanBlock>1)panel.append(button("אינדקס קודם",()=>{if(!busy){scanBlock=Math.max(1,scanBlock-25);void load();}}));
    if(r.next_block)panel.append(button("אינדקס הבא",()=>{if(!busy){scanBlock=r.next_block;void load();}}));
    if(!r.items.length)panel.append(el("p","אין מקטעי טקסט בחילוץ."));
   }else{
    if(r.block!==wantedBlock||r.offset!==wantedOffset||typeof r.text!=="string"||Array.from(r.text).length>2000)throw Error("reader segment");
    panel.append(el("h5","מקטע "+r.block+" מתוך "+r.count+(r.page?" · עמוד "+r.page:r.paragraph?" · פסקה "+r.paragraph:"")));
    const text=el("p");text.dir="auto";text.className="reader-text";
    const marked=mode==="verify"&&anchor?.block===r.block?splitAnchor(r.text,r.offset,anchor):null;
    if(marked)text.append(document.createTextNode(marked.before),el("mark",marked.quote),document.createTextNode(marked.after));
    else {text.textContent=r.text;if(mode==="verify")panel.append(el("p","לא ניתן להתאים את הציטוט למקטע. אין אימות חזותי."));}
    panel.append(text,el("p",r.text.length?"תווים "+r.offset+"–"+(r.offset+Array.from(r.text).length-1)+" מתוך "+r.characters:"מקטע ריק"));
    if(offset>1)panel.append(button("טקסט קודם",()=>go(block,Math.max(1,offset-2000))));
    else if(block>1)panel.append(button("מקטע קודם",()=>go(block-1)));
    if(r.next_offset)panel.append(button("המשך הטקסט",()=>go(block,r.next_offset)));
    else if(r.next_block)panel.append(button("מקטע הבא",()=>go(r.next_block)));
   }
   status.textContent="טקסט מחולץ בלבד. אין כאן אימות של המסמך החזותי.";
  }catch{if(alive()&&opened&&token===epoch){panel.replaceChildren();status.textContent="לא ניתן לטעון את המקור. בדוק הרשאות או נסה שוב.";panel.append(button("נסה שוב",()=>load()));}}
  finally{if(token===epoch){busy=false;reflect();}}
 }
 root.append(el("p","המציג מבוסס חילוץ טקסט ולא תצוגת מסמך מקורי."),toggle,controls,status,panel);
 return root;
}
