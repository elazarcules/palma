// WPM-A0: synthetic attention projection only. No transport, push, auth, real messages or storage.
import {attentionRoute} from "./attention-policy.mjs";
const seeds={
 personal:{alerts:[{id:"p-a1",title:"משימה חדשה לסקירה",detail:"נדרשת סקירת משימה בסביבת ההדגמה.",route:"tasks",unread:true},{id:"p-a2",title:"בדיקת מועדים",detail:"תזכורת דמה לבדיקת מועדים, לא מועד משפטי מחייב.",route:"time",unread:true}],messages:[{id:"p-m1",title:"מאיה · שיחה לדוגמה",detail:"אפשר לעבור יחד על טיוטת ההדגמה?",unread:true}]},
 firm:{alerts:[{id:"f-a1",title:"מסמכים לסקירה במשרד",detail:"פעילות דמה במרחב המשרד.",route:"docs",unread:true}],messages:[{id:"f-m1",title:"עמית במשרד · שיחה לדוגמה",detail:"האם המסמך מוכן לסקירה?",unread:true},{id:"f-m2",title:"צוות המשרד · שיחה לדוגמה",detail:"עדכון דמה לצוות.",unread:true}]}
};
const channels=["alerts","messages"];
export function createAttention(){
 const stores=new Map(Object.entries(seeds).map(([scope,v])=>[scope,structuredClone(v)]));
 function rows(scope,channel){if(!channels.includes(channel)||!stores.has(scope))throw Error("Unknown attention scope/channel");return stores.get(scope)[channel];}
 return Object.freeze({
  list(scope,channel){return structuredClone(rows(scope,channel).filter(r=>channel==="messages"||attentionRoute({kind:r.route==="tasks"?"task.pending":r.route==="docs"?"review.pending":"task.pending",workspace:scope},{workspace:scope,authorized:true}).channel==="queue"));},
  counts(scope){return Object.fromEntries(channels.map(k=>[k,rows(scope,k).filter(x=>x.unread).length]));},
  read(scope,channel,id){const r=rows(scope,channel).find(x=>x.id===id);if(!r)return false;r.unread=false;return true;},
  reset(scope){if(!stores.has(scope))throw Error("Unknown scope");stores.set(scope,structuredClone(seeds[scope]));}
 });
}
export function attentionCount(n){if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid count");return n===0?"":n>99?"99+":String(n);}
