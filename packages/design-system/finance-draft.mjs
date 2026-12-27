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

// Dependency: finance.document-issuance (canonical marker tracked separately).
// UI intent guidance only: not a tax eligibility decision or a posting engine.
export const FINANCE_EVENTS=Object.freeze([
 {id:"payment-new",label:"קיבלתי שכר טרחה ללא חשבונית קודמת",document:"חשבונית מס/קבלה",intent:"חשבונית מס/קבלה",guidance:"כאשר סוג הישות, מועד החיוב ופרטי התקבול מאפשרים זאת. בדמו אין אימות זכאות."},
 {id:"payment-existing",label:"קיבלתי תשלום על חשבונית קיימת",document:"קבלה",intent:"קבלה",guidance:"מתעדת קבלת תשלום; במוצר נדרש שיוך לחשבונית כדי למנוע הכנסה כפולה."},
 {id:"request",label:"אני מבקש תשלום",document:"חשבון עסקה / דרישת תשלום",intent:"בקשת תשלום",guidance:"מפרט את הסכום המבוקש, ואינו מעיד שהכסף התקבל."},
 {id:"service",label:"השלמתי שירות וטרם קיבלתי תשלום",document:"חשבונית מס, אם מועד החיוב מחייב",intent:"הכנת חשבונית",guidance:"הבחירה תלויה בכללי הישות ובמועד החיוב. טיוטת דמה בלבד, לא קביעה חשבונאית."},
 {id:"quote",label:"אני מכין הצעת שכר טרחה",document:"הצעת שכר טרחה",intent:null,guidance:"הצעה אינה תקבול. מחבר ההצעה טרם מחובר."},
 {id:"deposit",label:"קיבלתי כסף לפיקדון או לנאמנות",document:"קבלה על פיקדון",intent:null,guidance:"כספי לקוח אינם שכר טרחה; נדרש מסלול פיקדונות נפרד ואישור מקצועי."},
 {id:"expense",label:"שילמתי הוצאה עבור לקוח",document:"הוצאת לקוח",intent:null,guidance:"יש לשייך ללקוח ולתיק. טיפול במס ובהחזר נקבע לאחר בדיקה."},
 {id:"correction",label:"אני צריך לתקן פעולה קודמת",document:"תיקון לפי מצב הרשומה",intent:null,guidance:"יש לפתוח את מסמך המקור; אין למחוק או להפיק מחדש מסמך סופי באופן אוטומטי."}
].map(Object.freeze));
export function financeEvent(id){return FINANCE_EVENTS.find(e=>e.id===id)??null;}
// Dependency: finance.accounting-ledger (canonical marker tracked separately).
export function draftImpact(state){
 if(state?.stage!=="review"||!FINANCE_INTENTS.includes(state.intent)||parseDemoAgorot(state.amount)===null)return null;
 return Object.freeze([
  Object.freeze(["מסמך","טיוטת דמה בלבד"]),
  Object.freeze(["רישום ביומן","לא נרשם"]),
  Object.freeze(["מע״מ","לא חושב"]),
  Object.freeze(["יתרה לאחר פעולה","לא ידועה"])
 ]);
}
