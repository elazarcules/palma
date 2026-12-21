// Synthetic, ephemeral application data. Not a server or authorization boundary.
export const WORKSPACES=Object.freeze({personal:"10000000-0000-0000-0000-000000000001",firm:"10000000-0000-0000-0000-000000000002"});
const uid=(prefix,n)=>prefix+"000000-0000-0000-0000-"+String(n).padStart(12,"0");
const clauses=(days,price,liability)=>[
 ["4.1","תנאי תשלום","התשלום יבוצע בתוך "+days+" ימים ממועד החתימה."],
 ["5.1","תמורה","התמורה תעמוד על "+price+" ש״ח."],
 ["8.1","אחריות","המוכר יישא באחריות לנזקים "+liability+"."],
 ["9.1","הודעות","כל הודעה תישלח בכתב."]
];
function initial(key){
 const p=key==="personal",m=uid(p?"21":"31",1),m2=uid(p?"21":"31",2),d=p?"22":"32",t=p?"23":"33";
 return {matters:[{id:m,title:p?"רכישת דירה — משפחת ארז (דמה)":"הסכם שירות — חברת אופק (דמה)",type:p?"מקרקעין":"מסחרי",status:"פעיל",number:p?"P-101":"F-201",person:"נועה ארז (דמה)"},{id:m2,title:p?"בדיקת הסכם שכירות (דמה)":"ייעוץ מסחרי (דמה)",type:"חוזים",status:"בטיפול",number:p?"P-102":"F-202",person:"אורי לב (דמה)"}],
 documents:[{id:uid(d,1),matter:m,title:"הסכם — גרסה 3",version:3,clauses:clauses(30,"1,850,000","ישירים")},{id:uid(d,2),matter:m,title:"הסכם — גרסה 4",version:4,clauses:clauses(14,"1,950,000","ישירים ועקיפים")},{id:uid(d,3),matter:m2,title:"נספח — גרסה 1",version:1,clauses:[["1","נספח","הנספח הוא חלק מההסכם."]]}],
 tasks:[{id:uid(t,1),matter:m,title:"סקירת השינויים בהסכם",done:false},{id:uid(t,2),matter:m2,title:"הכנת רשימת שאלות ללקוח",done:false}],
 people:[{name:"נועה ארז (דמה)",role:"לקוחה",initial:"נא",matter:m},{name:"אורי לב (דמה)",role:"לקוח",initial:"אל",matter:m2},{name:"מאיה גל (דמה)",role:"קולגה",initial:"מג",matter:null}],
 inbox:[{id:uid(p?"24":"34",1),title:"טיוטת חוזה התקבלה",source:"דוא״ל סינתטי",matter:m,read:false}],
 events:["נוצרה סביבת ההדגמה"],comparisons:[]};
}
export function diffClauses(oldDoc,newDoc){
 const a=new Map(oldDoc.clauses.map(([id,title,text])=>[id,{title,text}]));
 const b=new Map(newDoc.clauses.map(([id,title,text])=>[id,{title,text}]));
 return [...new Set([...a.keys(),...b.keys()])].flatMap(id=>{
  const x=a.get(id),y=b.get(id);
  if(x&&y&&x.text===y.text&&x.title===y.title)return [];
  return [{id,title:y?.title??x?.title,before:x?.text??null,after:y?.text??null,operation:!x?"insert":!y?"delete":"replace",numeric:JSON.stringify((x?.text??"").match(/\d[\d,]*/g))!==JSON.stringify((y?.text??"").match(/\d[\d,]*/g))}];
 });
}
export function createModel(){
 const stores={personal:initial("personal"),firm:initial("firm")};let count=100;
 const get=key=>{if(!Object.hasOwn(stores,key))throw Error("Unknown demo workspace");return stores[key];};
 const log=(s,text)=>s.events.unshift(text);
 return Object.freeze({
  read:key=>structuredClone(get(key)),
  capture(key,id){
   const s=get(key),i=s.inbox.find(x=>x.id===id);if(!i||i.read)return false;
   i.read=true;s.documents.push({id:uid("50",++count),matter:i.matter,title:"טיוטה שנקלטה מהתיבה (דמה)",version:1,clauses:[["1","הערה","טיוטה לבדיקה אנושית."]]});
   log(s,"טיוטת דמה שויכה לתיק");return true;
  },
  createMatter(key){
   const s=get(key),n=++count,m={id:uid("51",n),title:"תיק חדש להדגמה "+n,type:"כללי",status:"פעיל",number:"D-"+n,person:"טרם שויך"};
   s.matters.unshift(m);log(s,"נפתח תיק דמה "+m.number);return structuredClone(m);
  },
  rpc(key,name,p){
   const s=get(key);
   if(p.p_workspace!==WORKSPACES[key])throw Error("Workspace mismatch");
   if(name==="palma_complete_task"){
    const task=s.tasks.find(x=>x.id===p.p_resource);if(!task)throw Error("Unknown task");
    if(task.done)return false;task.done=true;log(s,"הושלמה משימה: "+task.title);return true;
   }
   if(name==="palma_request_comparison_in_workspace"){
    const a=s.documents.find(x=>x.id===p.p_old),b=s.documents.find(x=>x.id===p.p_new);
    if(!a||!b||a.id===b.id)throw Error("Invalid document selection");
    const existing=s.comparisons.find(x=>x.old===a.id&&x.new===b.id);if(existing)return existing.id;
    const c={id:uid("52",++count),old:a.id,new:b.id,oldTitle:a.title,newTitle:b.title,changes:diffClauses(a,b)};
    s.comparisons.unshift(c);log(s,"בוצעה השוואת דמה");return c.id;
   }
   throw Error("Unknown demo action");
  },
  setTaskDone(key,id,done){
   const s=get(key),task=s.tasks.find(x=>x.id===id);
   if(typeof done!=="boolean"||!task||task.done===done)return false;
   task.done=done;log(s,(done?"בוצעה מחדש משימה: ":"בוטלה השלמת משימה: ")+task.title);return true;
  },
  reset(key){get(key);stores[key]=initial(key);}
 });
}
