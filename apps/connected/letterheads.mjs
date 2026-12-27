// Local synthetic stationery editor. No external assets, markup or browser persistence.
export const fields={ "office-name":"שם משרד",address:"כתובת",phone:"טלפון",mobile:"נייד",email:"דוא״ל",website:"אתר",fax:"פקס",whatsapp:"WhatsApp",linkedin:"LinkedIn",facebook:"Facebook",tiktok:"TikTok",x:"X",instagram:"Instagram",youtube:"YouTube",telegram:"Telegram",other:"טקסט נוסף","page-number":"מספר עמוד"};
const languages={he:"עברית",en:"English",ar:"العربية"};
const fonts={sans:"sans-serif",serif:"serif","noto-sans":"Noto Sans Hebrew, Noto Sans Arabic, sans-serif","noto-serif":"Noto Serif Hebrew, Noto Serif Arabic, serif",arial:"Arial, sans-serif",times:"Times New Roman, serif"};
const style=language=>({font:"sans",size:11,color:"#202020",lineHeight:1.3,align:"start",direction:language==="en"?"ltr":"rtl",bold:false,underline:false,strike:false,slant:"normal",gap:2});
export function emptyLetterhead(language){return {title:languages[language],margins:{top:18,right:18,bottom:18,left:18},header:{style:style(language),rows:[]},footer:{style:style(language),rows:[]}};}
export function renderLetterhead(doc,layout,language){
 const paper=doc.createElement("article");paper.className="letterhead-paper";paper.lang=language;paper.dir=language==="en"?"ltr":"rtl";
 for(const side of ["top","right","bottom","left"])paper.style.setProperty("padding-"+side,(layout.margins[side]/210*100)+"%");
 function setStyle(n,s){n.dir=s.direction;n.style.fontFamily=fonts[s.font];n.style.fontSize=s.size+"pt";n.style.color=s.color;n.style.lineHeight=String(s.lineHeight);n.style.textAlign=s.align;n.style.fontWeight=s.bold?"700":"400";n.style.textDecoration=[s.underline?"underline":"",s.strike?"line-through":""].filter(Boolean).join(" ")||"none";n.style.marginBlockEnd=s.gap+"pt";if(s.slant!=="normal")n.style.transform="skewX("+(s.slant==="left"?12:-12)+"deg)";}
 for(const zone of ["header","body","footer"]){
  const n=doc.createElement(zone==="body"?"div":zone);n.className="letterhead-"+zone;
  if(zone==="body"){n.textContent=language==="en"?"Document content":language==="ar"?"محتوى المستند":"גוף המסמך";paper.append(n);continue;}
  for(const row of layout[zone].rows){const line=doc.createElement("div");line.textContent=row.field==="page-number"?"1":row.text;setStyle(line,row.style??layout[zone].style);n.append(line);}
  paper.append(n);
 }
 return paper;
}
export function mountLetterheads(host,{workspace,api,current}){
 const doc=host.ownerDocument,el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
 const root=el("details"),body=el("div"),status=el("p");root.className="palma-disclosure letterhead-editor";status.setAttribute("role","status");root.append(el("summary","זהות משרדית ותבניות מסמכים"),status,body);host.replaceChildren(root);
 let disposed=false,epoch=0,controller=null,busy=false,pending=null,uncertain=false,catalog=null,lang=null,record=null,layout=null;
 const valid=()=>!disposed&&current()&&root.open&&root.isConnected&&!doc.hidden;
 const tell=t=>status.textContent=t;
 const button=(t,fn)=>{const b=el("button",t);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy)fn();});return b;};
 function clear(){catalog=null;lang=null;record=null;layout=null;body.replaceChildren();}
 function stop(){epoch++;controller?.abort();controller=null;if(pending)uncertain=true;pending=null;busy=false;clear();}
 function check(e){if(!valid()||e!==epoch)throw Error("stale");}
 async function read(path,p,e){const r=await api(path,{workspace,...p},controller.signal);check(e);return r;}
 function fail(e){if(valid()&&epoch===e){stop();tell("לא ניתן לאמת נתונים או הרשאות. נסה טעינה מחדש.");body.append(button("טעינה מחדש",()=>void load()));}}
 async function load(language=null,revision=null){
  stop();if(!valid())return;controller=new AbortController();busy=true;const e=epoch;tell("טוען תבניות");
  try{catalog=await read("/api/letterhead-catalog",{},e);if(typeof catalog?.canManage!=="boolean"||!Object.hasOwn(languages,catalog.defaultLanguage)||!Array.isArray(catalog.templates))throw Error("catalog");
   lang=language??catalog.defaultLanguage;record=await read("/api/letterhead-resolve",{language:lang,revision},e);
   if(record.language!==lang||!["saved","missing"].includes(record.status)||!Number.isSafeInteger(record.revision))throw Error("record");
   layout=record.status==="saved"?structuredClone(record.layout):emptyLetterhead(lang);busy=false;draw();tell(uncertain?"תוצאת שמירה קודמת אינה ודאית. בדוק את הגרסה השמורה.":"תצוגה מקומית בלבד. לא מופק מסמך.");
  }catch{fail(e);}
 }
 function control(parent,label,type,value,onChange,attrs={}){
  const l=el("label",label),i=el(type==="select"?"select":"input");i.setAttribute("aria-label",label);
  if(type==="select"){for(const [v,t] of attrs.options){const o=el("option",t);o.value=v;i.append(o);}}
  else{i.type=type;i.autocomplete="off";for(const [k,v] of Object.entries(attrs))i.setAttribute(k,String(v));}
  if(type==="checkbox")i.checked=value;else i.value=String(value);
  i.addEventListener(type==="text"||type==="number"||type==="color"?"input":"change",()=>{if(valid()&&!busy)onChange(type==="checkbox"?i.checked:type==="number"?Number(i.value):i.value);});l.append(i);parent.append(l);return i;
 }
 function draw(){
  body.replaceChildren();const tools=el("div");body.append(tools);
  control(tools,"שפת תבנית","select",lang,v=>void load(v),{options:Object.entries(languages)});
  tools.append(el("p","ברירת מחדל: "+languages[catalog.defaultLanguage]+" · "+(record.revision?"גרסה "+record.revision:"טרם נשמרה תבנית בשפה זו")));
  const latest=catalog.templates.find(t=>t.language===lang)?.revision??0;
  if(record.revision>1)tools.append(button("גרסה קודמת",()=>void load(lang,record.revision-1)));
  if(record.revision<latest)tools.append(button("גרסה עדכנית",()=>void load(lang)));
  if(uncertain){tools.append(button("בדקתי את הגרסה השמורה",()=>{uncertain=false;draw();}));}
  const preview=el("section");preview.className="letterhead-preview";preview.setAttribute("aria-label","תצוגה מקדימה של נייר מכתבים");
  function refresh(){
   preview.replaceChildren(renderLetterhead(doc,layout,lang));
   let weak=false;
   for(const zone of ["header","footer"])for(const row of layout[zone].rows){
    const s=row.style??layout[zone].style;
    if(!/^#[a-f0-9]{6}$/i.test(s.color)){weak=true;continue;}
    const rgb=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    const contrast=1.05/(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]+0.05);
    if(contrast<4.5)weak=true;
   }
   if(weak)preview.append(el("p","אזהרה: חלק מהטקסט על רקע נייר לבן בניגודיות נמוכה. מומלץ לבחור צבע כהה יותר."));
  }
  const editable=catalog.canManage&&!uncertain&&record.revision===latest;
  if(editable){
   const form=el("form");form.className="finance-terms-form";body.append(form);
   control(form,"שם התבנית","text",layout.title,v=>{layout.title=v;},{required:"",maxlength:100});
   const margins=el("details");margins.append(el("summary","שולי עמוד במ״מ"));form.append(margins);
   for(const [k,l] of Object.entries({top:"עליון",right:"ימני",bottom:"תחתון",left:"שמאלי"}))control(margins,"שול "+l,"number",layout.margins[k],v=>{layout.margins[k]=v;refresh();},{min:8,max:40,step:1,required:""});
   function editStyle(parent,s,prefix){
    const change=k=>v=>{s[k]=v;refresh();};
    control(parent,prefix+" גופן","select",s.font,change("font"),{options:[["sans","Sans serif"],["serif","Serif"],["noto-sans","Noto Sans"],["noto-serif","Noto Serif"],["arial","Arial"],["times","Times New Roman"]]});
    control(parent,prefix+" גודל בנקודות","number",s.size,change("size"),{min:7,max:36,step:1,required:""});
    control(parent,prefix+" צבע","color",s.color,change("color"));
    control(parent,prefix+" גובה שורה","number",s.lineHeight,change("lineHeight"),{min:1,max:2.5,step:0.1,required:""});
    control(parent,prefix+" רווח בין שדות בנקודות","number",s.gap,change("gap"),{min:0,max:12,step:1,required:""});
    control(parent,prefix+" יישור","select",s.align,change("align"),{options:[["start","תחילת שורה"],["center","מרכז"],["end","סוף שורה"],["justify","לשני הצדדים"]]});
    control(parent,prefix+" כיוון","select",s.direction,change("direction"),{options:[["rtl","מימין לשמאל"],["ltr","משמאל לימין"],["auto","אוטומטי"]]});
    for(const [k,l] of Object.entries({bold:"מודגש",underline:"קו תחתון",strike:"קו חוצה"}))control(parent,prefix+" "+l,"checkbox",s[k],change(k));
    control(parent,prefix+" הטיה","select",s.slant,change("slant"),{options:[["normal","רגיל"],["left","שמאלה"],["right","ימינה"]]});
   }
   for(const [zone,title] of [["header","כותרת עליונה"],["footer","כותרת תחתונה"]]){
    const section=el("section"),region=layout[zone],opts=el("details");section.append(el("h4",title),opts);opts.append(el("summary","עיצוב "+title));editStyle(opts,region.style,title);form.append(section);
    const rows=el("div");section.append(rows);
    function rowEditor(){
     rows.replaceChildren();
     for(const [i,r] of region.rows.entries()){
      const row=el("fieldset"),label=title+" שדה "+(i+1);row.append(el("legend",label));
      control(row,label+" סוג","select",r.field,v=>{r.field=v;r.text=v==="page-number"?"{page}":r.text==="{page}"?"":r.text;rowEditor();refresh();},{options:Object.entries(fields)});
      if(r.field!=="page-number")control(row,label+" תוכן","text",r.text,v=>{r.text=v;refresh();},{required:"",maxlength:240});
      const up=button("העלה "+label,()=>{[region.rows[i-1],region.rows[i]]=[region.rows[i],region.rows[i-1]];rowEditor();refresh();});up.disabled=i===0;
      const down=button("הורד "+label,()=>{[region.rows[i+1],region.rows[i]]=[region.rows[i],region.rows[i+1]];rowEditor();refresh();});down.disabled=i===region.rows.length-1;
      row.append(up,down,button("הסר "+label,()=>{region.rows.splice(i,1);rowEditor();refresh();}));
      const override=el("div");control(row,label+" עיצוב עצמאי","checkbox",!!r.style,v=>{r.style=v?structuredClone(region.style):null;rowEditor();refresh();});
      if(r.style){editStyle(override,r.style,label);row.append(override);}rows.append(row);
     }
     const add=button("הוסף שדה ל"+title,()=>{region.rows.push({field:"office-name",text:"",style:null});rowEditor();refresh();});add.disabled=region.rows.length>=24;rows.append(add);
    }
    rowEditor();
   }
   const save=el("button","שמירת תבנית");save.type="submit";form.append(save);
   form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!form.reportValidity())return;void commit("/api/letterhead-save",{workspace,language:lang,expected:record.revision,operation:crypto.randomUUID(),layout:structuredClone(layout)});});
   if(record.status==="saved"&&lang!==catalog.defaultLanguage)tools.append(button("קבע כברירת מחדל",()=>void commit("/api/letterhead-default",{workspace,language:lang,expected:catalog.defaultRevision,operation:crypto.randomUUID()})));
   tools.append(el("p","לוגו משרד: חיבור לנכס תמונה מאומת טרם נתמך. אין להדביק כתובת תמונה חיצונית."));
  }else if(!catalog.canManage)tools.append(el("p","צפייה בלבד. ניהול תבניות לבעלי המרחב."));
  body.append(el("h4","תצוגה מקדימה"),el("p","המחשת פריסה, לא דף מודפס או PDF מאומת. גופנים תלויים בזמינות במכשיר."),preview);refresh();
 }
 async function commit(path,p){
  if(!valid()||busy)return;pending={path,p};busy=true;const e=epoch;tell("שומר תבנית");
  for(const n of body.querySelectorAll("button,input,select"))n.disabled=true;
  try{const r=await api(path,p);check(e);if(!["saved","conflict"].includes(r?.status))throw Error("result");pending=null;uncertain=false;busy=false;await load(p.language);if(valid())tell(r.status==="conflict"?"התבנית השתנתה. נטענה הגרסה העדכנית.":"נשמר.");}
  catch{if(!valid()||e!==epoch)return;busy=false;uncertain=true;clear();tell("לא ניתן לאמת את השמירה. בדוק את אותה בקשה או את הגרסה השמורה.");body.append(button("בדיקת אותה שמירה מחדש",()=>{if(pending)void commit(pending.path,pending.p);}),button("בדיקת הגרסה השמורה",()=>{const language=pending?.p.language;pending=null;void load(language);}));}
 }
 root.addEventListener("toggle",()=>{if(root.open)void load();else stop();});
 function visibility(){if(doc.hidden){stop();root.open=false;}}
 doc.addEventListener("visibilitychange",visibility);
 return ()=>{disposed=true;stop();doc.removeEventListener("visibilitychange",visibility);host.replaceChildren();};
}
