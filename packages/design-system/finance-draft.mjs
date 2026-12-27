// Synthetic, local-only draft. No accounting records, tax computation or payment API.
export const FINANCE_INTENTS=Object.freeze(["הכנת חשבונית","בקשת תשלום","חשבונית מס/קבלה","קבלה","חשבונית עצמית"]);
export function parseDemoAgorot(raw){
 if(typeof raw!=="string"||!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw))return null;
 const [whole,fraction=""]=raw.split("."),n=Number(whole)*100+Number(fraction.padEnd(2,"0"));
 return Number.isSafeInteger(n)&&n>0?n:null;
}
export function formatDemoAgorot(n){
 if(!Number.isSafeInteger(n)||n<=0)throw new TypeError("Invalid amount");
 return Math.floor(n/100)+"."+String(n%100).padStart(2,"0");
}
export const DEMO_OUTCOMES=Object.freeze({success:"התרחיש המדומה הסתיים. לא הופק מסמך ולא הועבר כסף.",failure:"התרחיש המדומה נכשל. לא בוצעה פעולה חיצונית.",unknown:"תוצאה מדומה לא ידועה. נדרש בירור; אין ניסיון חוזר אוטומטי.",cancel:"התרחיש המדומה בוטל."});
export function newFinanceDraft(intent){
 if(!FINANCE_INTENTS.includes(intent))throw new TypeError("Unknown draft intent");
 return Object.freeze({intent,amount:"",stage:"draft",outcome:null});
}
export function financeDraft(state,action,value){
 switch(action){
 case "edit":return state.stage==="draft"&&typeof value==="string"?Object.freeze({...state,amount:value}):state;
 case "review":return state.stage==="draft"&&parseDemoAgorot(state.amount)!==null?Object.freeze({...state,stage:"review"}):state;
 case "back":return state.stage==="review"?Object.freeze({...state,stage:"draft"}):state;
 case "simulate":return state.stage==="review"&&parseDemoAgorot(state.amount)!==null&&Object.hasOwn(DEMO_OUTCOMES,value)?Object.freeze({...state,stage:"result",outcome:value}):state;
 case "reset":return newFinanceDraft(state.intent);
 default:throw new TypeError("Unknown draft action");
 }
}
