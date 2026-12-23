/* Palma 4.4 — authoring data: five rounded centerlines per hand, 48-unit coordinates. */
export const hands={
 open:['M24 42C33 41 37 34 37 27L37 12','M30 26L30 6','M23 24L23 3','M16 29L16 7','M24 42C14 41 13 33 9 28C7 25 5 24 3 24'],
 offer:['M3 34C10 34 14 28 20 29C29 31 39 27 44 19','M20 29C26 25 34 23 39 16','M17 26C24 21 30 20 34 13','M13 24C18 19 23 19 26 14','M3 34C8 23 13 15 20 16C23 17 23 20 21 22'],
 cup:['M5 37C15 38 24 37 31 30C38 23 41 15 40 10','M30 26C32 19 34 14 33 9','M24 29C25 20 27 15 25 10','M17 31C19 23 20 17 17 14','M5 37C5 25 9 20 13 21C16 22 14 27 15 30'],
 curl:['M11 41C13 35 17 33 22 30C30 27 35 20 34 12','M26 29C32 25 32 16 27 15C24 14 23 18 24 20','M21 30C26 26 25 18 21 18C18 18 17 22 18 24','M15 32C20 29 20 23 16 22C13 21 12 25 13 27','M11 41C7 36 5 29 8 24C10 21 13 22 14 25'],
 fist:['M13 41C7 34 7 25 10 20C13 15 19 15 23 19C28 14 36 16 39 24C41 32 36 39 29 41','M12 23C17 20 22 22 22 27','M22 21C27 20 30 23 29 28','M30 23C34 22 37 25 36 30','M13 41C19 39 25 34 24 29C23 25 18 25 16 29'],
 okay:['M13 42C9 35 11 28 17 24C22 20 28 21 29 16C30 11 23 8 20 12C17 16 19 21 23 23','M25 8L31 2','M31 11L39 5','M34 16L44 13','M13 42C23 40 32 34 35 25'],
 snap:['M12 42C10 34 14 26 23 20C31 15 33 10 30 5','M23 20C19 12 17 8 13 8','M18 28C22 24 26 26 25 31','M24 34C29 29 33 32 31 36','M12 42C23 40 30 37 33 32'],
 three:['M23 42C30 40 34 35 34 29','M16 26L16 7','M23 24L23 3','M30 26L30 7','M23 42C13 40 9 34 11 28C13 24 18 26 20 30'],
 four:['M24 42C33 40 37 34 37 26L37 12','M30 26L30 6','M23 24L23 3','M16 29L16 7','M24 42C14 40 12 34 16 30C19 27 23 28 25 31'],
 hook:['M11 40C7 28 11 17 22 14C32 11 39 17 36 24C33 30 27 28 26 23','M22 14C24 7 30 5 35 8','M17 16C17 8 21 4 26 5','M12 21C8 14 9 8 14 5','M11 40C21 38 25 33 24 28'],
 // Flat grouped fingers make a visor; the lower thumb is tucked. No lens or magnifier.
 visor:['M12 42C9 31 13 22 20 17C26 13 36 13 44 14','M21 17C29 10 37 10 44 10','M20 17C29 18 36 18 43 18','M18 19C25 23 34 23 41 23','M12 42C20 37 24 31 22 27C20 24 16 26 15 30'],
 // An oblique side-facing hand. The inner edge is used for actual high-five contact.
 high:['M4 40C10 36 17 28 21 23C24 19 24 15 24 12','M20 24C17 18 19 11 21 7','M17 27C12 22 14 12 16 8','M13 30C8 25 8 18 10 14','M4 40C1 34 1 28 4 25C7 22 9 26 10 30'],
 bloom:['M24 43C14 34 11 25 15 16C18 10 21 6 22 3','M15 16C7 13 5 7 7 4','M14 22C6 20 2 15 2 11','M15 29C8 29 3 25 2 21','M24 43C28 34 26 24 22 20'],
 cover:['M6 34C7 22 14 12 24 9C30 7 37 10 42 14','M16 17C23 15 31 16 37 21','M12 23C20 21 28 24 33 28','M9 28C15 28 22 31 26 35','M6 34C10 39 18 39 22 36'],
 point:['M24 42C25 36 31 34 31 28C31 23 27 21 20 21','M24 18L24 3','M17 16C14 14 11 16 13 21L16 26','M10 21C7 19 6 23 9 30C12 36 17 40 24 42','M20 21C16 20 16 16 18 14']
};
// id | Hebrew | family | pose | action | milliseconds | hand count | priority | risk
export const additions=[
['soft-wave','שלום עדין','social','open','soft',1450,1,'A','L'],['grand-wave','שלום נלהב','social','open','grand',2250,1,'B','L'],['farewell','להתראות','social','open','farewell',1850,1,'A','L'],['welcome-in','ברוך הבא','social','offer','welcome',1950,1,'A','M'],['double-welcome','ברוכים הבאים','social','offer','double-open',2450,2,'A','L'],['hand-to-heart','הערכה','social','cup','inward',1850,1,'B','M'],['courtesy-bow','קידה מכבדת','social','open','bow',1900,1,'B','M'],['excuse-me','סליחה, רגע','social','open','raise',1400,1,'B','M'],
['down','למטה','guide','point','down',1500,1,'A','L'],['present','הנה האפשרות','guide','offer','present',1800,1,'A','L'],['double-present','הצגה בשתי ידיים','guide','offer','frame',2200,2,'B','L'],['beckon','בואו לכאן','guide','curl','beckon',2100,1,'C','H'],['reveal','חשיפה','guide','open','reveal',1950,1,'A','L'],['select','בחירה','guide','point','tap',1450,1,'B','M'],['expand','הרחבה','guide','open','expand',2100,2,'A','L'],['gather','כינוס','guide','cup','gather',2200,2,'A','L'],
['okay','מדויק','feedback','okay','hold',1550,1,'C','H'],['snap','נקישת אצבעות','feedback','snap','snap',1450,1,'C','M'],['hold','רגע','feedback','open','brake',1750,1,'A','L'],['retry','ניסיון נוסף','feedback','open','retry',1850,1,'A','L'],['relief','הקלה','feedback','open','relief',2200,1,'A','L'],['count-three','שלוש','feedback','three','count',1550,1,'B','M'],['count-four','ארבע','feedback','four','count',1550,1,'B','M'],['celebrate','חגיגה','feedback','open','celebrate',2400,2,'A','L'],
['high-five','כיף','team','high','highfive',2200,2,'A','L'],['fist-bump','מפגש אגרופים','team','fist','bump',1900,2,'B','M'],['pass','מסירה','team','offer','pass',2500,2,'A','L'],['receive','קבלה','team','cup','receive',2300,2,'A','L'],['link','חיבור','team','hook','link',2300,2,'A','L'],['build','בנייה משותפת','team','cup','build',2550,2,'A','L'],['shield','הגנה','team','cover','shield',2200,2,'A','L'],['support','תמיכה','team','offer','support',2400,2,'A','L'],
['search','חיפוש','emotion','visor','search',2600,1,'A','L'],['shrug','לא בטוח','emotion','offer','shrug',2050,2,'A','M'],['concern','תשומת לב','emotion','curl','concern',1800,1,'B','M'],['apology','מצטערים','emotion','cup','apology',2100,1,'B','M'],['encourage','קדימה','emotion','offer','encourage',1750,1,'B','L'],['settle','הרגעה','emotion','cover','settle',2450,2,'A','L'],['listen','מקשיבים','emotion','cup','listen',1900,1,'C','M'],
['bloom','פריחה','dance','bloom','bloom',2600,2,'A','L'],['bud','ניצן','dance','bloom','bud',2450,2,'B','L'],['wings','כנפיים','dance','open','wings',2700,2,'B','L'],['conduct','ניצוח','dance','point','conduct',2500,1,'C','M'],['balance','איזון','dance','offer','balance',2700,2,'B','L'],['ripple','גל','dance','open','ripple',2400,1,'C','L']
];
