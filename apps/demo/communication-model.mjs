// Synthetic UX only. No transport, model, customer data or persistent browser storage.
const scopes=["personal","firm"], validScope=s=>scopes.includes(s);
const clone=v=>structuredClone(v);
export function createCommunication(){
 const map=new Map(),chats=new Map(),visited=new Set();let seq=0;
 const threadKey=(s,id)=>JSON.stringify([s,id]);
 return Object.freeze({
  firstTools(s){if(!validScope(s)||visited.has(s))return false;visited.add(s);return true;},
  messages(s,seed){if(!validScope(s)||!seed?.id)return [];const k=threadKey(s,seed.id);if(!map.has(k))map.set(k,[{id:"initial",role:"peer",text:seed.detail}]);return clone(map.get(k));},
  send(s,seed,text,reply,attachment,data){if(!validScope(s)||!seed?.id||typeof text!=="string"||text.length>1000||(!text.trim()&&!attachment))return null;
   const k=threadKey(s,seed.id);this.messages(s,seed);const rows=map.get(k);if(rows.length>=100||reply&&!rows.some(m=>m.id===reply))return null;
   const doc=attachment?data.documents.find(d=>d.id===attachment):null;if(attachment&&!doc)return null;
   const entry={id:"m"+(++seq),role:"self",text:text.trim(),reply:reply??null,attachment:doc?{id:doc.id,matter:doc.matter}:null};rows.push(entry);return clone(entry);
  },
  chat(s,m){return validScope(s)?clone(chats.get(threadKey(s,m??null))??[]):[];},
  chatHistory(s,data){
   if(!validScope(s))return [];
   return [...chats].flatMap(([k,rows])=>{
    const [scope,matter]=JSON.parse(k);if(scope!==s||!rows.length)return [];
    const context=matter===null?null:data.matters.find(m=>m.id===matter);if(matter!==null&&!context)return [];
    return [{matter,title:context?.title??"שיחה במרחב",last:rows.at(-1).q,count:rows.length,order:rows.at(-1).id}];
   }).sort((a,b)=>b.order-a.order).map(({order,...entry})=>entry);
  },
  ask(s,m,text,data){if(!validScope(s)||typeof text!=="string"||!text.trim()||text.length>400||m!==null&&!data.matters.some(x=>x.id===m))return false;
   const k=threadKey(s,m),rows=chats.get(k)??[];if(rows.length>=30)return false;
   const q=text.trim(),n=q.replace(/[?؟.]+$/,"").trim(),byMatter=x=>m===null||x.matter===m;
   let answer,items=[],proposal=null;
   if(["משימות פתוחות","הצג משימות פתוחות","מה המשימות הפתוחות"].includes(n)){answer="משימות פתוחות בהקשר הנבחר (נתוני דמה):";items=data.tasks.filter(x=>byMatter(x)&&!x.done).map(x=>x.title);}
   else if(["מסמכים בתיק","הצג מסמכים","אילו מסמכים קיימים"].includes(n)){answer="מסמכים בהקשר הנבחר (נתוני דמה):";items=data.documents.filter(byMatter).map(x=>x.title);}
   else if(["תיקים פעילים","הצג תיקים פעילים"].includes(n)){answer="תיקים פעילים בהקשר הנבחר (נתוני דמה):";items=data.matters.filter(x=>(m===null||x.id===m)&&x.status==="פעיל").map(x=>x.title);}
   else if(["הכנת חשבונית","הכן טיוטת חשבונית","בקשת תשלום","הכן בקשת תשלום"].includes(n)){
    const intent=["הכנת חשבונית","הכן טיוטת חשבונית"].includes(n)?"הכנת חשבונית":"בקשת תשלום";
    proposal={kind:"finance-draft",intent};answer="אפשר לפתוח טיוטת דוגמה מובנית ולערוך אותה ידנית. לא תבוצע פעולה אוטומטית.";
   }
   else answer="אין עדיין מנוע AI פעיל. אפשר לבחור אחת מהשאילתות המובנות או לפתוח תוצר דמה להשוואה ועריכה.";
   rows.push({id:++seq,q,answer,items,proposal,matched:answer.startsWith("אין עדיין")===false});chats.set(k,rows);return true;
  },
  reset(s){if(!validScope(s))return;for(const k of [...map.keys()])if(JSON.parse(k)[0]===s)map.delete(k);for(const k of [...chats.keys()])if(JSON.parse(k)[0]===s)chats.delete(k);visited.delete(s);}
 });
}
