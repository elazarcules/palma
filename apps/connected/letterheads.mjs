// Local synthetic stationery editor. No external assets, markup or browser persistence.
export const fields={ "office-name":"שם משרד",address:"כתובת",phone:"טלפון",mobile:"נייד",email:"דוא״ל",website:"אתר",fax:"פקס",whatsapp:"WhatsApp",linkedin:"LinkedIn",facebook:"Facebook",tiktok:"TikTok",x:"X",instagram:"Instagram",youtube:"YouTube",telegram:"Telegram",other:"טקסט נוסף","page-number":"מספר עמוד"};
const languages={he:"עברית",en:"English",ar:"العربية"};
const families={general:"כללי",contract:"הסכמים",litigation:"כתבי בי-דין",accounting:"הנהלת חשבונות",report:"דוחות",letter:"מכתבים",custom:"מותאם אישית"};
const fonts={sans:"sans-serif",serif:"serif","noto-sans":"Noto Sans Hebrew, Noto Sans Arabic, sans-serif","noto-serif":"Noto Serif Hebrew, Noto Serif Arabic, serif",arial:"Arial, sans-serif",times:"Times New Roman, serif"};
const style=language=>({font:"sans",size:11,color:"#202020",lineHeight:1.3,align:"start",direction:language==="en"?"ltr":"rtl",bold:false,underline:false,strike:false,slant:"normal",gap:2});
export function emptyLetterhead(language){return {title:languages[language],margins:{top:18,right:18,bottom:18,left:18},header:{style:style(language),rows:[]},footer:{style:style(language),rows:[]}};}
export function renderLetterhead(doc,layout,language,paintLogo=()=>{}){
 const paper=doc.createElement("article");paper.className="letterhead-paper";paper.lang=language;paper.dir=language==="en"?"ltr":"rtl";
 for(const side of ["top","right","bottom","left"])paper.style.setProperty("padding-"+side,(layout.margins[side]/210*100)+"%");
 function setStyle(n,s){n.dir=s.direction;n.style.fontFamily=fonts[s.font];n.style.fontSize=s.size+"pt";n.style.color=s.color;n.style.lineHeight=String(s.lineHeight);n.style.textAlign=s.align;n.style.fontWeight=s.bold?"700":"400";n.style.textDecoration=[s.underline?"underline":"",s.strike?"line-through":""].filter(Boolean).join(" ")||"none";n.style.marginBlockEnd=s.gap+"pt";if(s.slant!=="normal")n.style.transform="skewX("+(s.slant==="left"?12:-12)+"deg)";}
 for(const zone of ["header","body","footer"]){
  const n=doc.createElement(zone==="body"?"div":zone);n.className="letterhead-"+zone;
  if(zone==="body"){n.textContent=language==="en"?"Document content":language==="ar"?"محتوى المستند":"גוף המסמך";paper.append(n);continue;}
  const placement=layout.logos?.[zone];
  function logo(){if(!placement)return;const frame=doc.createElement("div"),canvas=doc.createElement("canvas");frame.className="letterhead-logo";frame.style.textAlign=placement.align;canvas.setAttribute("role","img");canvas.setAttribute("aria-label","לוגו המשרד");canvas.style.inlineSize=(placement.widthMm/(210-layout.margins.left-layout.margins.right)*100)+"%";canvas.style.maxInlineSize="100%";canvas.style.blockSize="auto";frame.append(canvas);n.append(frame);paintLogo(canvas,placement);}
  if(placement?.position==="before")logo();
  for(const row of layout[zone].rows){const line=doc.createElement("div");line.textContent=row.field==="page-number"?"1":row.text;setStyle(line,row.style??layout[zone].style);n.append(line);}
  if(placement?.position==="after")logo();
  paper.append(n);
 }
 return paper;
}
export function mountLetterheads(host,{workspace,api,current}){
 const doc=host.ownerDocument,el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
 const root=el("details"),body=el("div"),status=el("p");root.className="palma-disclosure letterhead-editor";status.setAttribute("role","status");root.append(el("summary","זהות משרדית ותבניות מסמכים"),status,body);host.replaceChildren(root);
 let disposed=false,epoch=0,controller=null,busy=false,pending=null,uncertain=false,catalog=null,lang=null,record=null,layout=null,assets=[],imageCache=new Map(),library=null,named=null,family="general",profile=null,profileDraft=null,baseline=null,createDraft=null,uploadDraft=null,branchDraft=null,branchContactsDraft=null;
 const valid=()=>!disposed&&current()&&root.open&&root.isConnected&&!doc.hidden;
 const tell=t=>status.textContent=t;
 const button=(t,fn)=>{const b=el("button",t);b.type="button";b.addEventListener("click",()=>{if(valid()&&!busy){fn();if(valid()&&!busy)syncDirty();}});return b;};
 function clear(){catalog=null;lang=null;record=null;layout=null;assets=[];library=null;named=null;family="general";profile=null;profileDraft=null;baseline=null;createDraft=null;uploadDraft=null;branchDraft=null;branchContactsDraft=null;imageCache.clear();body.replaceChildren();}
 function stop(){epoch++;controller?.abort();controller=null;if(pending)uncertain=true;pending=null;busy=false;clear();}
 function check(e){if(!valid()||e!==epoch)throw Error("stale");}
 async function read(path,p,e){const r=await api(path,{workspace,...p},controller.signal);check(e);return r;}
 function fail(e){if(valid()&&epoch===e){stop();tell("לא ניתן לאמת נתונים או הרשאות. נסה טעינה מחדש.");body.append(button("טעינה מחדש",()=>void load()));}}
 async function load(language=null,revision=null,template=null){
  stop();if(!valid())return;controller=new AbortController();busy=true;const e=epoch;tell("טוען תבניות");
  try{[catalog,assets,library]=await Promise.all([read("/api/letterhead-catalog",{},e),read("/api/brand-catalog",{},e),read("/api/letterhead-library",{},e)]);if(!Array.isArray(library?.templates)||library.templates.length>60||!Array.isArray(library.defaults)||library.canManage!==catalog.canManage)throw Error("library");if(!Array.isArray(assets)||assets.length>40)throw Error("assets");if(typeof catalog?.canManage!=="boolean"||!Object.hasOwn(languages,catalog.defaultLanguage)||!Array.isArray(catalog.templates))throw Error("catalog");
   lang=language??catalog.defaultLanguage;named=template;record=template?await read("/api/letterhead-named-read",{template,revision},e):await read("/api/letterhead-resolve",{language:lang,revision},e);if(template){if(record.status!=="saved"||record.template!==template||!Object.hasOwn(families,record.family))throw Error("named template");lang=record.language;family=record.family;}
   if(record.language!==lang||!["saved","missing"].includes(record.status)||!Number.isSafeInteger(record.revision))throw Error("record");
   profile=await read("/api/office-profile-read",{language:lang,revision:null},e);if(profile.language!==lang||!Array.isArray(profile.contacts)||profile.contacts.length>48||!Number.isSafeInteger(profile.revision))throw Error("profile");
   layout=record.status==="saved"?structuredClone(record.layout):emptyLetterhead(lang);baseline=structuredClone(layout);profileDraft=structuredClone(profile.contacts);createDraft={title:"",family,language:lang,copy:false};uploadDraft={name:"",file:null};branchDraft={id:null,revision:0,labels:{he:"",en:"",ar:""},baseline:{he:"",en:"",ar:""}};busy=false;draw();tell(uncertain?"תוצאת שמירה קודמת אינה ודאית. בדוק את הגרסה השמורה.":"תצוגה מקומית בלבד. לא מופק מסמך.");
  }catch{fail(e);}
 }
 function dirty(){
  return {template:!!baseline&&!!layout&&JSON.stringify(layout)!==JSON.stringify(baseline),profile:!!profile&&!!profileDraft&&JSON.stringify(profileDraft)!==JSON.stringify(profile.contacts),create:!!createDraft&&(createDraft.title!==""||createDraft.family!==family||createDraft.language!==lang||createDraft.copy),upload:!!uploadDraft&&(uploadDraft.name!==""||!!uploadDraft.file),branch:!!branchDraft&&JSON.stringify(branchDraft.labels)!==JSON.stringify(branchDraft.baseline),branchContacts:!!branchContactsDraft&&JSON.stringify(branchContactsDraft.contacts)!==JSON.stringify(branchContactsDraft.baseline)};
 }
 function syncDirty(){
  const d=dirty();
  for(const form of body.querySelectorAll("form[data-edit-domain]")){
   const blocked=Object.entries(d).some(([key,value])=>key!==form.dataset.editDomain&&value);
   for(const n of form.querySelectorAll("button,input,select")){
    if(blocked&&!n.disabled){n.disabled=true;n.dataset.draftBlocked="true";}
    else if(!blocked&&n.dataset.draftBlocked){n.disabled=false;delete n.dataset.draftBlocked;}
   }
  }
  for(const n of body.querySelectorAll("[data-draft-notice]"))n.hidden=!Object.values(d).some(Boolean);
  const discard=body.querySelector("[data-draft-discard]");if(discard)discard.hidden=!Object.values(d).some(Boolean);
 }
 function navigate(language=null,revision=null,template=null){
  const d=dirty();if(Object.values(d).some(Boolean)){
   const languageSelect=body.querySelector('[aria-label="שפת תבנית"]'),templateSelect=body.querySelector('[aria-label="תבנית בשפה זו"]');
   if(languageSelect)languageSelect.value=lang;if(templateSelect)templateSelect.value=named??"";
   tell("יש לשמור או לבטל את העריכה לפני מעבר לתבנית אחרת.");return;
  }
  void load(language,revision,template);
 }
 function control(parent,label,type,value,onChange,attrs={}){
  const l=el("label",label),i=el(type==="select"?"select":"input");i.setAttribute("aria-label",label);
  if(type==="select"){for(const [v,t] of attrs.options){const o=el("option",t);o.value=v;i.append(o);}}
  else{i.type=type;i.autocomplete="off";for(const [k,v] of Object.entries(attrs))i.setAttribute(k,String(v));}
  if(type==="checkbox")i.checked=value;else i.value=String(value);
  i.addEventListener(type==="text"||type==="number"||type==="color"?"input":"change",()=>{if(valid()&&!busy){onChange(type==="checkbox"?i.checked:type==="number"?Number(i.value):i.value);if(valid()&&!busy)syncDirty();}});l.append(i);parent.append(l);return i;
 }
 async function paintLogo(canvas,placement,onReady=()=>{}){
  const e=epoch,key=placement.asset+":"+placement.digest;
  try{
   if(!imageCache.has(key))imageCache.set(key,read("/api/brand-read",{asset:placement.asset,digest:placement.digest},e));
   const r=await imageCache.get(key);check(e);
   if(r.id!==placement.asset||r.digest!==placement.digest||!Number.isInteger(r.width)||!Number.isInteger(r.height)||r.width<1||r.width>1024||r.height<1||r.height>1024||typeof r.png!=="string"||r.png.length>699052)throw Error("image");
   const bytes=Uint8Array.from(atob(r.png),c=>c.charCodeAt(0));
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
   if(digest!==r.digest)throw Error("digest");
   const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
   try{check(e);if(!canvas.isConnected)return;if(bitmap.width!==r.width||bitmap.height!==r.height)throw Error("dimensions");canvas.width=r.width;canvas.height=r.height;canvas.getContext("2d").drawImage(bitmap,0,0);onReady();}finally{bitmap.close();}
  }catch{if(valid()&&epoch===e&&canvas.isConnected){const p=el("p","לא ניתן לאמת את תמונת הלוגו.");canvas.replaceWith(p);}}
 }
 function draw(){
  body.replaceChildren();const tools=el("div");body.append(tools);
  control(tools,"שפת תבנית","select",lang,v=>navigate(v),{options:Object.entries(languages)});
  tools.append(el("p","ברירת מחדל: "+languages[catalog.defaultLanguage]+" · "+(record.revision?"גרסה "+record.revision:"טרם נשמרה תבנית בשפה זו")));
  const latest=named?(library.templates.find(t=>t.id===named)?.revision??0):(catalog.templates.find(t=>t.language===lang)?.revision??0);
  control(tools,"תבנית בשפה זו","select",named??"",v=>navigate(lang,null,v||null),{options:[["","תבנית כללית קיימת"],...library.templates.filter(t=>t.language===lang).map(t=>[t.id,t.title+" · "+families[t.family]+(t.archived?" · בארכיון":"")])]});
  if(named)tools.append(el("p","משפחת מסמכים: "+families[family]));
  if(record.revision>1)tools.append(button("גרסה קודמת",()=>navigate(lang,record.revision-1,named)));
  if(record.revision<latest)tools.append(button("גרסה עדכנית",()=>navigate(lang,null,named)));
  if(uncertain){tools.append(button("בדקתי את הגרסה השמורה",()=>{uncertain=false;draw();}));}
  const notice=el("p","יש עריכה שטרם נשמרה. ניתן לשמור אותה או לבטל אותה במפורש.");notice.dataset.draftNotice="true";notice.hidden=true;tools.append(notice);
  const discard=button("ביטול עריכות שלא נשמרו",()=>{layout=structuredClone(baseline);profileDraft=structuredClone(profile.contacts);createDraft={title:"",family,language:lang,copy:false};uploadDraft={name:"",file:null};branchDraft={id:null,revision:0,labels:{he:"",en:"",ar:""},baseline:{he:"",en:"",ar:""}};branchContactsDraft=null;draw();tell("העריכות שלא נשמרו בוטלו.");});discard.dataset.draftDiscard="true";discard.hidden=true;tools.append(discard);
  const preview=el("section");preview.className="letterhead-preview";preview.setAttribute("aria-label","תצוגה מקדימה של נייר מכתבים");
  function refresh(){
   preview.replaceChildren(renderLetterhead(doc,layout,lang,(canvas,placement)=>void paintLogo(canvas,placement)));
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
  const item=named?library.templates.find(t=>t.id===named):null;
  const editable=catalog.canManage&&!uncertain&&record.revision===latest&&!item?.archived;
  if(item?.archived)tools.append(el("p","תבנית בארכיון. אפשר לעיין בגרסאות קודמות, אך לא לבחור אותה למסמך חדש."));
  if(item&&catalog.canManage&&!uncertain&&record.revision===latest){
   const lifecycle=el("details");lifecycle.append(el("summary","ניהול מחזור חיי התבנית"));tools.append(lifecycle);
   const activeDefaults=library.defaults.filter(d=>d.template===named);
   if(activeDefaults.length&&!item.archived){
    lifecycle.append(el("p","כדי להעביר לארכיון, יש להסיר או להחליף תחילה את ברירות המחדל הבאות."));
    for(const d of activeDefaults)lifecycle.append(button("הסר ברירת מחדל: "+families[d.family],()=>void commit("/api/letterhead-family-default",{workspace,template:null,language:d.language,family:d.family,expected:d.revision,operation:crypto.randomUUID()})));
   }else lifecycle.append(button(item.archived?"שחזור תבנית מהארכיון":"העברה לארכיון",()=>{
    if(lifecycle.querySelector("[data-confirm-lifecycle]"))return;
    lifecycle.append(el("p",item.archived?"התבנית תחזור לספריית הבחירה. ברירות מחדל קודמות לא ישוחזרו.":"התבנית לא תהיה זמינה למסמכים חדשים. גרסאות קודמות יישמרו. אם היא מוגדרת כברירת מחדל לסניף או לישות, יש להסיר תחילה את ההגדרה."));
    const confirm=button(item.archived?"אישור שחזור":"אישור העברה לארכיון",()=>void commit("/api/letterhead-lifecycle",{workspace,template:named,expected:item.lifecycleRevision??0,operation:crypto.randomUUID(),archived:!item.archived}));confirm.dataset.confirmLifecycle="true";lifecycle.append(confirm);
   }));
  }
  const identity=el("details");identity.append(el("summary","פרטי המשרד המרכזיים"),el("p",languages[lang]+" · "+(profile.revision?"גרסה "+profile.revision:"טרם נשמר פרופיל")),el("p","פרטים המיועדים להצגה חיצונית בלבד. פרופיל זה אינו משנה את זהות הישות המשפטית או החשבונאית."));tools.append(identity);
  if(catalog.canManage&&!uncertain){
   const form=el("form"),list=el("div"),contacts=profileDraft;form.dataset.editDomain="profile";
   form.className="finance-terms-form";form.append(el("p","שמירת הפרופיל אינה מעדכנת תבניות שמורות. בזמן עריכת הפרופיל, עריכת התבנית מושהית עד שמירה או ביטול."),list);identity.append(form);
   const types=Object.entries(fields).filter(([k])=>k!=="page-number");
   function contactRows(){
    list.replaceChildren();
    for(const [i,r] of contacts.entries()){
     const item=el("fieldset"),prefix="פרט משרד "+(i+1);item.append(el("legend",prefix));
     control(item,prefix+" סוג","select",r.field,v=>{r.field=v;},{options:types});
     control(item,prefix+" תוכן","text",r.text,v=>r.text=v,{required:"",maxlength:240});
     item.append(button("הסר "+prefix,()=>{contacts.splice(i,1);contactRows();}));list.append(item);
    }
    const add=button("הוספת פרט משרד",()=>{contacts.push({id:crypto.randomUUID(),field:"office-name",text:""});contactRows();});add.disabled=contacts.length>=48;list.append(add);
   }
   contactRows();const save=el("button","שמירת פרופיל המשרד");save.type="submit";form.append(save);
   form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!form.reportValidity())return;void commit("/api/office-profile-save",{workspace,language:lang,expected:profile.revision,operation:crypto.randomUUID(),contacts:structuredClone(contacts)});});
  }else for(const r of profile.contacts)identity.append(el("p",fields[r.field]+": "+r.text));
  if(catalog.canManage&&!uncertain){
   const create=el("details");create.append(el("summary","תבנית חדשה או שכפול"));tools.append(create);
   const form=el("form"),title=el("input");form.dataset.editDomain="create";title.value=createDraft.title;title.addEventListener("input",()=>{if(valid()&&!busy){createDraft.title=title.value;syncDirty();}});title.required=true;title.maxLength=100;title.autocomplete="off";const titleLabel=el("label","שם תבנית חדשה");titleLabel.append(title);form.append(titleLabel);create.append(form);
   control(form,"משפחת תבנית חדשה","select",createDraft.family,v=>createDraft.family=v,{options:Object.entries(families)});
   control(form,"שפת תבנית חדשה","select",createDraft.language,v=>createDraft.language=v,{options:Object.entries(languages)});
   control(form,"שכפול העיצוב והתוכן הנוכחיים","checkbox",createDraft.copy,v=>createDraft.copy=v);
   form.append(el("p","בשכפול לשפה אחרת הקישורים לפרופיל מוסרים והטקסט נשאר כערך עצמאי. יש להתאים את התוכן ואת כיוון השדות ידנית."));const add=el("button","יצירת תבנית חדשה");add.type="submit";form.append(add);
   form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!title.value.trim())return;const {family:newFamily,language:newLang,copy}=createDraft;const l=copy?structuredClone(layout):emptyLetterhead(newLang);l.title=title.value.trim();if(newLang!==lang)for(const z of ["header","footer"])for(const r of l[z].rows)delete r.profile;void commit("/api/letterhead-named-save",{workspace,template:crypto.randomUUID(),language:newLang,family:newFamily,expected:0,operation:crypto.randomUUID(),layout:l});});
  }
  if(editable){
   const form=el("form");form.className="finance-terms-form";form.dataset.editDomain="template";body.append(form);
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
      control(row,label+" סוג","select",r.field,v=>{r.field=v;delete r.profile;r.text=v==="page-number"?"{page}":r.text==="{page}"?"":r.text;rowEditor();refresh();},{options:Object.entries(fields)});
      if(r.field!=="page-number"){
       control(row,label+" תוכן","text",r.text,v=>{r.text=v;delete r.profile;const source=row.querySelector("[data-profile-source]");if(source)source.textContent="ערך עצמאי";const select=row.querySelector("[data-profile-select]");if(select)select.value="";refresh();},{required:"",maxlength:240});
       const source=el("p",r.profile?"מקור: "+(r.profile.branch?"פרופיל סניף":"פרופיל משרד")+", גרסה "+r.profile.revision:"ערך עצמאי");source.dataset.profileSource="true";row.append(source);
       const matches=profile.contacts.filter(x=>x.field===r.field);
       const selector=control(row,label+" מקור בפרופיל","select",r.profile?.id&&!r.profile.branch&&matches.some(x=>x.id===r.profile.id)?r.profile.id:"",id=>{const contact=matches.find(x=>x.id===id);if(contact){r.text=contact.text;r.profile={id:contact.id,revision:profile.revision};}else delete r.profile;rowEditor();refresh();},{options:[["","ערך עצמאי"],...matches.map(x=>[x.id,x.text])]});selector.dataset.profileSelect="true";
       if(r.profile?.branch){
        row.append(el("p","פרט סניף מקובע. ניתן לבדוק את הגרסה העדכנית בלי לשנות את הגרסה השמורה."));
        row.append(button("עדכן מפרופיל הסניף: "+label,async()=>{
         const e=epoch,ref={...r.profile};try{
          const p=await read("/api/branch-profile-read",{branch:ref.branch,language:lang,revision:null},e);
          if(!row.isConnected||busy||!r.profile||JSON.stringify(r.profile)!==JSON.stringify(ref)||dirty().profile||dirty().create||dirty().upload||dirty().branch||dirty().branchContacts)return;
          if(p.branch!==ref.branch||p.language!==lang||!Array.isArray(p.contacts)||!Number.isSafeInteger(p.revision))throw Error("branch profile");
          const contact=p.contacts.find(x=>x.id===ref.id&&x.field===r.field);
          if(!contact){tell("הפרט אינו קיים בפרופיל העדכני. הערך הקודם נשמר.");return;}
          r.text=contact.text;r.profile={branch:ref.branch,id:ref.id,revision:p.revision};rowEditor();refresh();syncDirty();tell("הפרט עודכן בתצוגה. יש לשמור את התבנית.");
         }catch{if(valid()&&epoch===e&&row.isConnected)tell("לא ניתן לאמת את פרטי הסניף.");}
        }),button("נתק מהפרופיל: "+label,()=>{delete r.profile;rowEditor();refresh();}));
       }
       else if(r.profile&&r.profile.revision!==profile.revision){
        const contact=matches.find(x=>x.id===r.profile.id);
        if(contact)row.append(button("עדכן מהפרופיל: "+label,()=>{r.text=contact.text;r.profile={id:contact.id,revision:profile.revision};rowEditor();refresh();}));
        else row.append(el("p","הפרט אינו קיים בגרסה הנוכחית. הערך ההיסטורי נשמר."),button("נתק מהפרופיל: "+label,()=>{delete r.profile;rowEditor();refresh();}));
       }
      }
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
   form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!form.reportValidity())return;void commit(named?"/api/letterhead-named-save":"/api/letterhead-save",{workspace,language:lang,...(named?{template:named,family}:{}),expected:record.revision,operation:crypto.randomUUID(),layout:structuredClone(layout)});});
   if(!named&&record.status==="saved"&&lang!==catalog.defaultLanguage)tools.append(button("קבע כברירת מחדל",()=>void commit("/api/letterhead-default",{workspace,language:lang,expected:catalog.defaultRevision,operation:crypto.randomUUID()})));
   if(named&&record.status==="saved"){const defaults=el("details");defaults.append(el("summary","ברירות מחדל למשפחות מסמכים"));tools.append(defaults);for(const [key,label] of Object.entries(families).filter(([key])=>family==="general"||key===family)){const d=library.defaults.find(x=>x.language===lang&&x.family===key);if(d?.template===named)defaults.append(el("p",label+" · ברירת מחדל"));else defaults.append(button("קבע כברירת מחדל: "+label,()=>void commit("/api/letterhead-family-default",{workspace,template:named,language:lang,family:key,expected:d?.revision??0,operation:crypto.randomUUID()})));}}
   const brand=el("details");brand.append(el("summary","לוגואים משרדיים"),el("p","PNG או JPEG עד 512 KiB. לאחר עיבוד מקומי נדרש אישור פרסום של הבעלים. אין להעלות נתוני אמת בסביבת הבדיקה."));tools.append(brand);
   const upload=el("form"),name=el("input"),file=el("input"),label=el("label","שם הלוגו"),fileLabel=el("label","קובץ לוגו");
   upload.dataset.editDomain="upload";name.value=uploadDraft.name;name.addEventListener("input",()=>{if(valid()&&!busy){uploadDraft.name=name.value;syncDirty();}});file.addEventListener("change",()=>{if(valid()&&!busy){uploadDraft.file=file.files[0]??null;syncDirty();}});name.required=true;name.maxLength=100;name.autocomplete="off";file.type="file";file.accept="image/png,image/jpeg";file.required=true;label.append(name);fileLabel.append(file);const send=el("button","העברת לוגו לעיבוד");send.type="submit";upload.append(label,fileLabel,send);brand.append(upload);
   upload.addEventListener("submit",async ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!upload.reportValidity())return;const selected=uploadDraft.file,e=epoch;if(!selected||selected.size<1||selected.size>524288){tell("גודל הלוגו המותר עד 512 KiB.");return;}const assetLabel=name.value.trim();if(!assetLabel)return;busy=true;send.disabled=true;try{const bytes=new Uint8Array(await selected.arrayBuffer());check(e);let raw="";for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));busy=false;void commit("/api/brand-stage",{workspace,operation:crypto.randomUUID(),label:assetLabel,data:btoa(raw)});}catch{if(valid()&&epoch===e){busy=false;send.disabled=false;tell("לא ניתן לקרוא את הקובץ.");}}});
   for(const a of assets){
    const row=el("section");row.append(el("strong",a.label),el("p",({pending:"ממתין לעיבוד מקומי",normalized:"ממתין לאישור פרסום",published:"מאושר לשימוש",rejected:"נדחה"})[a.state]??"לא זמין"));brand.append(row);
    if(a.state==="pending")row.append(el("p","מזהה עיבוד: "+a.id));
    if(["pending","normalized"].includes(a.state))row.append(button("ביטול לוגו "+a.label,()=>{if(row.querySelector("[data-confirm-discard]"))return;const b=button("אישור מחיקת תוכן הלוגו שטרם פורסם",()=>void commit("/api/brand-discard",{workspace,asset:a.id}));b.dataset.confirmDiscard="true";row.append(b);}));
    if(a.state==="normalized"||a.state==="published"){
     const canvas=el("canvas");canvas.className="letterhead-asset-preview";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","תצוגת לוגו "+a.label);
     row.append(button("הצגת לוגו "+a.label,()=>{row.append(canvas);void paintLogo(canvas,{asset:a.id,digest:a.digest},()=>{if(a.state==="normalized"&&!row.querySelector("[data-publish]")){const b=button("אישור שימוש בלוגו "+a.label,()=>void commit("/api/brand-publish",{workspace,asset:a.id,digest:a.digest}));b.dataset.publish="true";row.append(b);}});}));
    }
   }
   for(const [zone,title] of [["header","כותרת עליונה"],["footer","כותרת תחתונה"]]){
    const block=el("section");form.insertBefore(block,save);block.append(el("h4","לוגו · "+title));
    const published=assets.filter(a=>a.state==="published"),currentLogo=layout.logos?.[zone];
    control(block,"לוגו ב"+title,"select",currentLogo?.asset??"",id=>{
     layout.logos??={header:null,footer:null};const a=published.find(x=>x.id===id);layout.logos[zone]=a?{asset:a.id,digest:a.digest,widthMm:40,align:"start",position:"before"}:null;draw();
    },{options:[["","ללא לוגו"],...published.map(a=>[a.id,a.label])]});
    if(currentLogo){
     control(block,title+" רוחב לוגו במ״מ","number",currentLogo.widthMm,v=>{currentLogo.widthMm=v;refresh();},{min:10,max:80,step:1,required:""});
     control(block,title+" יישור לוגו","select",currentLogo.align,v=>{currentLogo.align=v;refresh();},{options:[["start","תחילת שורה"],["center","מרכז"],["end","סוף שורה"]]});
     control(block,title+" מיקום לוגו","select",currentLogo.position,v=>{currentLogo.position=v;refresh();},{options:[["before","לפני שדות"],["after","אחרי שדות"]]});
    }
   }
  }else if(!catalog.canManage)tools.append(el("p","צפייה בלבד. ניהול תבניות לבעלי המרחב."));
  const scopePanel=el("details"),scopeBody=el("div");
  scopePanel.append(el("summary","סניפים וישויות מנפיקות"),el("p","סניפים הם יחידות תצוגה; ישות מנפיקה נקבעת במערכת הכספים ואינה משתנה בעקבות בחירת תבנית."),scopeBody);tools.append(scopePanel);
  let scopeTicket=0,scopeReady=false;
  async function scopes(){
   const e=epoch,t=++scopeTicket;scopeBody.replaceChildren(el("p","טוען סניפים וישויות מורשות"));
   try{
    const [branches,entities]=await Promise.all([read("/api/office-branches",{},e),read("/api/finance-entities",{after:null},e)]);
    if(!scopePanel.isConnected||!scopePanel.open||t!==scopeTicket)return;
    if(!Array.isArray(branches)||branches.length>30||!Array.isArray(entities)||entities.length>50)throw Error("scope list");
    scopeBody.replaceChildren();
    if(catalog.canManage&&!uncertain){
     const form=el("form");form.dataset.editDomain="branch";form.className="finance-terms-form";scopeBody.append(form);
     const area=el("div");form.append(area);
     const branchSelector=control(form,"סניף לעריכה","select",branchDraft.id??"",id=>{
      if(dirty().branch){branchSelector.value=branchDraft.id??"";tell("יש לשמור או לבטל את עריכת הסניף לפני מעבר.");return;}
      const b=branches.find(x=>x.id===id);const labels=b?structuredClone(b.labels):{he:"",en:"",ar:""};
      branchDraft={id:b?.id??null,revision:b?.revision??0,labels,baseline:structuredClone(labels)};branchFields();
     },{options:[["","סניף חדש"],...branches.map(b=>[b.id,b.labels[lang]])]});
     function branchFields(){area.replaceChildren();for(const [k,label] of Object.entries(languages))control(area,"שם הסניף "+label,"text",branchDraft.labels[k],v=>branchDraft.labels[k]=v,{required:"",maxlength:100});}
     branchFields();const save=el("button","שמירת סניף");save.type="submit";form.append(save);
     form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!form.reportValidity())return;void commit("/api/office-branch-save",{workspace,branch:branchDraft.id??crypto.randomUUID(),expected:branchDraft.revision,operation:crypto.randomUUID(),labels:structuredClone(branchDraft.labels)});});
    }
    const contactPanel=el("details"),contactArea=el("div");
    contactPanel.append(el("summary","פרטי קשר של סניפים"),el("p","פרטים בשפת התבנית הנוכחית, המיועדים להצגה חיצונית. שינוי בפרופיל אינו משנה תבניות שמורות."));scopeBody.append(contactPanel);
    let contactTicket=0;
    const contactSelector=control(contactPanel,"סניף לפרטי קשר","select",branchContactsDraft?.branch??"",id=>{
     if(dirty().branchContacts){contactSelector.value=branchContactsDraft.branch;tell("יש לשמור או לבטל את עריכת פרטי הסניף לפני מעבר.");return;}
     branchContactsDraft=null;void loadContacts(id);
    },{options:[["","בחר סניף"],...branches.map(b=>[b.id,b.labels[lang]])]});contactPanel.append(contactArea);
    async function loadContacts(id){
     const ct=++contactTicket;contactArea.replaceChildren();if(!id)return;
     try{
      const p=await read("/api/branch-profile-read",{branch:id,language:lang,revision:null},e);
      if(ct!==contactTicket||!contactArea.isConnected)return;
      if(p.branch!==id||p.language!==lang||!Number.isSafeInteger(p.revision)||!Array.isArray(p.contacts)||p.contacts.length>48)throw Error("branch profile");
      if(!branchContactsDraft||branchContactsDraft.branch!==id)branchContactsDraft={branch:id,revision:p.revision,contacts:structuredClone(p.contacts),baseline:structuredClone(p.contacts)};
      const draft=branchContactsDraft;
      const form=el("form"),list=el("div");form.dataset.editDomain="branchContacts";form.className="finance-terms-form";
      contactArea.append(el("p",languages[lang]+" · "+(draft.revision?"גרסה "+draft.revision:"טרם נשמר")),form);form.append(list);
      const editableContacts=catalog.canManage&&!uncertain;
      function contactRows(){
       list.replaceChildren();
       for(const [i,r] of draft.contacts.entries()){
        const item=el("fieldset"),prefix="פרט סניף "+(i+1);item.append(el("legend",prefix));
        if(editableContacts){
         control(item,prefix+" סוג","select",r.field,v=>r.field=v,{options:Object.entries(fields).filter(([k])=>k!=="page-number")});
         control(item,prefix+" תוכן","text",r.text,v=>r.text=v,{required:"",maxlength:240});
         item.append(button("הסר "+prefix,()=>{draft.contacts.splice(i,1);contactRows();}));
        }else item.append(el("p",fields[r.field]+": "+r.text));
        const saved=draft.baseline.find(x=>x.id===r.id&&x.field===r.field&&x.text===r.text);
        if(saved&&draft.revision&&editable){
         for(const [zone,title] of [["header","כותרת עליונה"],["footer","כותרת תחתונה"]]){
          item.append(button("שלב "+prefix+" ב"+title,()=>{
           if(Object.values(dirty()).some(Boolean)){tell("יש לשמור או לבטל את העריכה לפני שילוב פרט סניף.");return;}
           if(layout[zone].rows.length>=24){tell("הגעת למכסת השדות בכותרת.");return;}
           layout[zone].rows.push({field:saved.field,text:saved.text,style:null,profile:{branch:id,id:saved.id,revision:draft.revision}});draw();tell("פרט הסניף שולב. יש לשמור את התבנית.");
          }));
         }
        }
        list.append(item);
       }
       if(editableContacts){const add=button("הוסף פרט קשר לסניף",()=>{draft.contacts.push({id:crypto.randomUUID(),field:"address",text:""});contactRows();});add.disabled=draft.contacts.length>=48;list.append(add);}
      }
      contactRows();
      if(editableContacts){const save=el("button","שמירת פרטי קשר של סניף");save.type="submit";form.append(save);form.addEventListener("submit",ev=>{ev.preventDefault();if(!valid()||busy||uncertain||!form.reportValidity())return;void commit("/api/branch-profile-save",{workspace,branch:id,language:lang,expected:draft.revision,operation:crypto.randomUUID(),contacts:structuredClone(draft.contacts)});});}
      syncDirty();
     }catch{if(valid()&&contactArea.isConnected&&ct===contactTicket)contactArea.replaceChildren(el("p","לא ניתן לאמת את פרטי הסניף."));}
    }
    if(branchContactsDraft){contactPanel.open=true;void loadContacts(branchContactsDraft.branch);}
    const assign=el("div");scopeBody.append(el("h4","ברירות מחדל לפי יחידה"),assign);
    const available=[...branches.map(b=>({key:"branch:"+b.id,id:b.id,kind:"branch",label:b.labels[lang],edit:true})),...entities.map(b=>({key:"entity:"+b.id,id:b.id,kind:"entity",label:b.label,edit:b.permission==="edit"}))];
    if(entities.length===50)scopeBody.append(el("p","מוצגות עד 50 ישויות מורשות ראשונות."));
    let selected=null,selectedFamily=family,version=0,choice=null,requestTicket=0;
    const config=el("div");control(assign,"יחידה לברירת מחדל","select","",v=>{selected=available.find(x=>x.key===v)??null;void configLoad();},{options:[["","בחר יחידה"],...available.map(x=>[x.key,(x.kind==="branch"?"סניף: ":"ישות: ")+x.label])]});assign.append(config);
    async function configLoad(){
     const tt=++requestTicket;config.replaceChildren();if(!selected)return;
     try{
      const defaults=await read("/api/letterhead-scope-defaults",{kind:selected.kind,scope:selected.id},e);
      if(tt!==requestTicket||!config.isConnected||!scopePanel.open)return;
      if(!Array.isArray(defaults))throw Error("defaults");
      control(config,"משפחת מסמכים ליחידה","select",selectedFamily,v=>{selectedFamily=v;void configLoad();},{options:Object.entries(families)});
      const row=defaults.find(x=>x.language===lang&&x.family===selectedFamily);version=row?.revision??0;choice=row?.template??null;
      config.append(el("p","שפת ברירת המחדל: "+languages[lang]));
      const candidates=library.templates.filter(x=>!x.archived&&x.language===lang&&(x.family===selectedFamily||x.family==="general"));
      const field=control(config,"תבנית ברירת מחדל ליחידה","select",choice??"",v=>choice=v||null,{options:[["","ללא ברירת מחדל ייחודית"],...candidates.map(x=>[x.id,x.title])]});
      if(catalog.canManage&&selected.edit&&!uncertain)config.append(button("שמירת ברירת מחדל ליחידה",()=>void commit("/api/letterhead-scope-default",{workspace,kind:selected.kind,scope:selected.id,language:lang,family:selectedFamily,template:choice,expected:version,operation:crypto.randomUUID()})));
      else field.disabled=true;
     }catch{if(valid()&&tt===requestTicket&&config.isConnected)config.replaceChildren(el("p","לא ניתן לאמת גישה לברירות המחדל."));}
    }
    scopeReady=true;syncDirty();
   }catch{if(valid()&&scopePanel.isConnected&&t===scopeTicket)scopeBody.replaceChildren(el("p","לא ניתן לטעון יחידות מורשות."));}
  }
  scopePanel.addEventListener("toggle",()=>{if(scopePanel.open&&valid()&&!scopeReady)void scopes();else if(!scopePanel.open&&!scopeReady)scopeTicket++;});
  const chooser=el("details"),result=el("section");chooser.append(el("summary","בחירת תבנית למסמך"),el("p","בדיקת בחירה בלבד. עדיין לא מופק מסמך."));body.append(chooser);
  let docLang=lang,docFamily="general",choice="auto",explicit=null,ticket=0,docBranch=null,docEntity=null;
  control(chooser,"שפת המסמך","select",docLang,v=>{docLang=v;options();},{options:Object.entries(languages)});
  control(chooser,"סוג המסמך","select",docFamily,v=>{docFamily=v;options();},{options:Object.entries(families)});
  const scopeChoices=el("div"),choices=el("div");chooser.append(scopeChoices,choices,result);
  let choiceLoad=0;
  async function loadScopeChoices(){
   const e=epoch,t=++choiceLoad;scopeChoices.replaceChildren();
   try{
    const [branches,entities]=await Promise.all([read("/api/office-branches",{},e),read("/api/finance-entities",{after:null},e)]);
    if(!chooser.isConnected||!chooser.open||t!==choiceLoad)return;
    control(scopeChoices,"סניף לבחירת תבנית","select",docBranch??"",v=>{docBranch=v||null;ticket++;result.replaceChildren();},{options:[["","ללא סניף"],...branches.map(b=>[b.id,b.labels[lang]])]});
    control(scopeChoices,"ישות מנפיקה לבחירת תבנית","select",docEntity??"",v=>{docEntity=v||null;ticket++;result.replaceChildren();},{options:[["","ללא ישות"],...entities.map(b=>[b.id,b.label])]});
    scopeChoices.append(el("p","כאשר נבחרו שניהם, ברירת מחדל של הישות קודמת לברירת מחדל של הסניף. הבחירה אינה משנה את זהות המנפיק."));
   }catch{if(valid()&&chooser.isConnected&&chooser.open&&t===choiceLoad)scopeChoices.replaceChildren(el("p","לא ניתן לטעון יחידות; הבחירה הכללית זמינה."));}
  }
  function options(){
   ticket++;result.replaceChildren();choices.replaceChildren();choice="auto";explicit=null;
   control(choices,"בחירת תבנית","select","auto",v=>{ticket++;result.replaceChildren();choice=v.startsWith("id:")?"named":v;explicit=choice==="named"?v.slice(3):null;},{options:[["auto","ברירת מחדל לסוג המסמך"],["legacy","תבנית כללית קיימת"],["none","ללא נייר מכתבים"],...library.templates.filter(t=>t.language===docLang&&!t.archived).map(t=>["id:"+t.id,t.title+" · "+families[t.family]])]});
  }
  options();chooser.append(button("בדיקת התבנית שנבחרה",async()=>{
   const e=epoch,t=++ticket;result.replaceChildren(el("p","טוען בחירה"));
   try{const r=await read(docBranch||docEntity?"/api/letterhead-context-select":"/api/letterhead-select",{...(docBranch||docEntity?{branch:docBranch,entity:docEntity}:{}),language:docLang,family:docFamily,choice,template:explicit,revision:null},e);
    if(t!==ticket||!chooser.isConnected||!chooser.open)return;result.replaceChildren();
    if(r.status==="missing"){result.append(el("p","אין תבנית מתאימה בשפת המסמך. יש לבחור במפורש או ללא נייר מכתבים."));return;}
    if(r.status==="none"){result.append(el("p","נבחר מסמך ללא נייר מכתבים."));return;}
    if(r.status!=="saved"||r.language!==docLang||!Number.isSafeInteger(r.revision)||!r.layout)throw Error("selection");
    result.append(el("p",r.layout.title+" · גרסה "+r.revision));if(r.selectionScope)result.append(el("p","מקור הבחירה: "+({entity:"ישות מנפיקה",branch:"סניף",workspace:"המשרד"})[r.selectionScope]));result.append(renderLetterhead(doc,r.layout,r.language,(canvas,placement)=>void paintLogo(canvas,placement)));
   }catch{if(valid()&&epoch===e&&ticket===t)result.replaceChildren(el("p","לא ניתן לאמת בחירה."));}
  }));
  chooser.addEventListener("toggle",()=>{if(chooser.open)void loadScopeChoices();else{ticket++;choiceLoad++;docBranch=null;docEntity=null;scopeChoices.replaceChildren();result.replaceChildren();}});
  body.append(el("h4","תצוגה מקדימה"),el("p","המחשת פריסה, לא דף מודפס או PDF מאומת. גופנים תלויים בזמינות במכשיר."),preview);refresh();syncDirty();
 }
 async function commit(path,p,context={language:lang,template:named}){
  if(!valid()||busy)return;
  const d=dirty(),templateSave=path==="/api/letterhead-save"||path==="/api/letterhead-named-save"&&p.template===named,profileSave=path==="/api/office-profile-save",createSave=path==="/api/letterhead-named-save"&&p.expected===0&&p.template!==named,uploadSave=path==="/api/brand-stage",branchSave=path==="/api/office-branch-save",branchContactsSave=path==="/api/branch-profile-save";
  if(d.template&&!templateSave||d.profile&&!profileSave||d.create&&!createSave||d.upload&&!uploadSave||d.branch&&!branchSave||d.branchContacts&&!branchContactsSave){tell("יש לשמור או לבטל את העריכה הפתוחה לפני הפעולה.");return;}
  pending={path,p,context};busy=true;const e=epoch;tell("שומר");
  for(const n of body.querySelectorAll("button,input,select"))n.disabled=true;
  try{const r=await api(path,p);check(e);if(!["saved","conflict"].includes(r?.status))throw Error("result");pending=null;uncertain=false;busy=false;
   if(r.status==="conflict"&&baseline){draw();tell("הגרסה השתנתה בשרת. העריכה נשמרת במסך בלבד. בטל אותה ועבור לגרסה העדכנית לפני שמירה חדשה.");return;}
   await load(p.language??context.language,null,p.template??context.template);if(valid())tell(r.status==="conflict"?"הגרסה השתנתה. נטענה הגרסה העדכנית.":"נשמר.");}
  catch{if(!valid()||e!==epoch)return;busy=false;uncertain=true;clear();tell("לא ניתן לאמת את השמירה. בדוק את אותה בקשה או את הגרסה השמורה.");body.append(button("בדיקת אותה שמירה מחדש",()=>{if(pending)void commit(pending.path,pending.p,pending.context);}),button("בדיקת הגרסה השמורה",()=>{const language=pending?.p.language??pending?.context.language,template=pending?.p.template??pending?.context.template;pending=null;void load(language,null,template);}));}
 }
 root.querySelector("summary").addEventListener("click",ev=>{const d=dirty();if(root.open&&(busy||Object.values(d).some(Boolean))){ev.preventDefault();tell("יש לשמור או לבטל את העריכה לפני סגירה.");}});
 root.addEventListener("toggle",()=>{if(root.open)void load();else stop();});
 function visibility(){if(doc.hidden){stop();root.open=false;}}
 doc.addEventListener("visibilitychange",visibility);
 return ()=>{disposed=true;stop();doc.removeEventListener("visibilitychange",visibility);host.replaceChildren();};
}
