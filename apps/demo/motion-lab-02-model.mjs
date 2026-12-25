// Lab-only finite state model; no authorization, financial or identity implementation.
export const JOURNEYS=Object.freeze({
 identity:{title:"כניסה לפאלמה",context:"סביבת עבודה · דוגמה",steps:[
 ["נעים להכיר","בחרו דרך כניסה","כניסה מדומה"],
 ["אימות","ממתינים לתוצאה מדומה","הצגת תוצאת דוגמה"],
 ["תוצאת אימות","בדיקת מצב הדוגמה","מעבר"],
 ["היום","סביבת עבודה סינתטית","חזרה"]]},
 card:{title:"תיקים",context:"תיק דוגמה · 3 משימות",steps:[
 ["תיק דוגמה","פרטים ופעולות","פתיחת כרטיס"],
 ["תיק דוגמה","מסמכים: 12 · משימות: 3","פתיחת פעולה"],
 ["משימה חדשה","טיוטת דוגמה · ללא שמירה","בדיקת טיוטה"],
 ["תוצאת פעולה","עדכון מדומה בלבד","חזרה"]]},
 invoice:{title:"כספים",context:"לקוח ותיק דוגמה · ללא יתרה אמיתית",steps:[
 ["הפקת חשבונית","הקשר לקוח ותיק","פתיחת טיוטה"],
 ["טיוטת חשבונית","עריכת סכום דוגמה","סקירה"],
 ["סקירת טיוטה","אין חישוב מס או מסמך חשבונאי","הדמיית בקשה"],
 ["תוצאת דוגמה","אין חשבונית שהופקה","חזרה"]]},
 payment:{title:"גבייה",context:"לקוח דוגמה · ללא פרטי תשלום",steps:[
 ["בקשת תשלום","סכום לדוגמה בלבד","פתיחת טיוטה"],
 ["סכום לתשלום","אין ספק סליקה מחובר","סקירה"],
 ["בדיקת בקשה","אין העברת כסף","הדמיית בקשה"],
 ["תוצאת סליקה מדומה","אין עסקה אמיתית","חזרה"]]},
 sheilta:{title:"שאילתא",context:"שיחה סינתטית · ללא מודל או מקור אמיתי",steps:[
 ["מה תרצו לעשות?","הכנת טיוטת חשבונית","פתיחת הצעה"],
 ["הצעת פעולה","טיוטה בלבד · אין שליחה אוטומטית","העברה לטופס"],
 ["טיוטת חשבונית","אותו הקשר · עריכה ידנית","הדמיית בקשה"],
 ["תוצאת דוגמה","אין פעולה חיצונית","חזרה"]]}
});
export const OUTCOMES=Object.freeze({
 success:"הצלחה מדומה בלבד",failure:"הפעולה המדומה נכשלה",unknown:"מצב לא ידוע · נדרש בירור, אין ניסיון חוזר אוטומטי",cancel:"הפעולה המדומה בוטלה"
});
export const MAX_STEP=3;
export function nextStep(step,delta){return Math.min(MAX_STEP,Math.max(0,Math.trunc(step)+Math.trunc(delta)));}
export function stepView(journey,step,outcome){
 const j=JOURNEYS[journey], row=j?.steps[step];
 if(!row||!Object.hasOwn(OUTCOMES,outcome))throw new TypeError("Invalid lab state");
 const resolved=journey==="identity"?step===2:step===MAX_STEP;
 const blocked=journey==="identity"&&step===2&&outcome!=="success";
 return {title:row[0],description:resolved?OUTCOMES[outcome]:row[1],action:blocked?"חזרה להתחלה":step===MAX_STEP?"חזרה להתחלה":row[2],resolved,blocked,kind:resolved?outcome:"neutral",money:["invoice","payment","sheilta"].includes(journey)&&step>0&&step<MAX_STEP};
}
export function normalizeAmount(value){return /^\d{1,7}(\.\d{0,2})?$/.test(value)&&Number(value)>0?value:null;}
