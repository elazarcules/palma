// @palma-gap marketing.public-measurement
import {knowledgePages,clusters} from "./knowledge.mjs";
// Public-facing copy. Capabilities describe the synthetic preview or an explicit design goal.
export const DOMAINS=Object.freeze({marketing:"https://palma.co.il",app:"https://hi.palma.co.il",demo:"https://demo.palma.co.il"});
export const FEATURE_STATUS=Object.freeze({matters:"preview",documents:"preview",time:"preview",finance:"preview",sheilta:"preview",export:"planned",integrations:"planned",production:"planned"});
const page=(slug,title,description,sections,kind="article")=>({slug,title,description,sections,kind});
export const locales={
 he:{
  lang:"he",dir:"rtl",brand:"פאלמה",nav:"ניווט ראשי",skip:"דילוג לתוכן",demo:"התנסו בפאלמה",home:"ראשי",product:"המוצר",knowledge:"מרכז הידע",about:"אודות",trust:"אמון ושקיפות",other:"English",preview:"אתר בתצוגה מוקדמת. הדמו מכיל מידע להמחשה בלבד.",
  heroTitle:"יותר משפט. פחות ניהול.",
  heroText:"תיקים, מסמכים, אנשים, זמן וכספים. פאלמה נבנית כדי שכל מה שמניע את המשרד שלכם יתחבר לסביבת עבודה אחת.",
  heroIntro:"סביבת עבודה חדשה לעורכי דין",explore:"גלו את המוצר",demoNote:"התנסות חופשית בדמו. ללא הרשמה וללא מידע אמיתי.",journeyIntro:"היכנסו דרך משימה שאתם מכירים מהיום שלכם.",capabilityIntro:"מהפתיחה של תיק ועד לסוף יום העבודה, הכל מתחיל מההקשר המקצועי.",valueTitle:"המשרד שלכם. בדרך שלכם.",closingKicker:"הצעד הראשון",specimenKicker:"יום העבודה",specimenContext:"תיק לדוגמה",specimenNow:"על סדר היום",specimenOpen:"התנסו בסביבת העבודה",
  specimen:{caption:"תרחיש להמחשה, לא צילום מסך",title:"תיק אחד. יום עבודה אחד.",matter:"לוי | הסכם שכירות (דוגמה)",rows:[["09:00","פגישה עם הלקוח","יומן","appointment"],["11:30","בדיקת טיוטת ההסכם","משימה","work"],["15:00","בדיקת מועד להגשה","מועד לבדיקה","deadline"]],foot:"מסמכים, משימות ומועדים נשארים בהקשר של אותו תיק."},
  audienceTitle:"לכל משרד נקודת התחלה אחרת.",
  audiences:[["עצמאיים","להתחיל לעבוד בצורה מסודרת, בלי לנהל תשתיות או לייצר שיטת עבודה מאפס."],["שותפים ומשרדים קטנים","ליצור מרחב משותף ולהגדיר מי רואה מה, בלי לוותר על העצמאות המקצועית."],["משרדים שמתפתחים","להוסיף אנשים ותהליכים באופן מבוקר, עם חלוקת אחריות ותיעוד."]],
  pathTitle:"תראו איך יום העבודה יכול להיראות.",
  journeys:[["פתיחת תיק","התנסו בקליטת תיק ובארגון משימות ומסמכים.","product/matters"],["יום עבודה","בדקו איך יומן, מועדים ושעות עבודה מקבלים הקשר שונה.","product/time"],["חיפוש ושאילתא","הכירו את דרך החיפוש והפעולות מתוך סביבת העבודה.","product/sheilta"]],
  capabilitiesTitle:"כל מה שמניע את המשרד.",
  capabilities:[["תיקים ומסמכים","ההקשר המקצועי במקום אחד","product/matters"],["זמן","יומן, מועדים וכרונולוגיה","product/time"],["כספים","משעות עבודה לתהליכי חיוב","product/finance"],["שאילתא","חיפוש ופעולות בשפה טבעית","product/sheilta"],["אנשים והרשאות","חברות במשרד אינה הרשאה לתיק","trust"],["מעבר בין מערכות","שליטה במידע ויציאה מתוכננת","guides/migration"]],
  faqTitle:"לפני שמתחילים",
  faqs:[["האם פאלמה זמינה לשימוש במשרד אמיתי?","עדיין לא. האתר מציג את כיוון המוצר ודמו עם נתונים סינתטיים. אין להזין בו פרטים אמיתיים של לקוחות או תיקים."],["האם צריך להתקין תוכנה כדי להתנסות?","לא. הדמו נפתח בדפדפן. אפליקציות ייעודיות ותנאי השימוש בגרסת הייצור יפורסמו לאחר אימות."],["מה המחיר?","מחירון ומסלולי שירות טרם פורסמו. אין בדמו רכישה, חיוב או התחייבות."],["האם אפשר להעביר מידע ממערכת קיימת?","ייבוא וייצוא מלאים הם חלק מכיוון המוצר. לפני מעבר אמיתי נדרשים אימות יכולות הייצוא, הרשאות ושחזור."],["האם שאילתא מבצעת מחקר משפטי?","בדמו היא מדגימה חיפוש ופעולות באמצעות נתונים מדומים וכללים מקומיים. אין בו מנוע מחקר משפטי חיצוני פעיל."]],
  closingTitle:"תנו לעצמכם יום עבודה אחר.",closingText:"פתחו תיק לדוגמה, נסו את הכלים והכירו את פאלמה בקצב שלכם.",footer:"פאלמה | סביבת עבודה משפטית בפיתוח",
  pages:[
   page("","יותר משפט. פחות ניהול.","פאלמה היא סביבת עבודה בפיתוח למשרדי עורכי דין בישראל. הכירו תיקים, זמן, אנשים, מסמכים וכספים בדמו סינתטי.",[
    ["משרד מתחיל באנשים, לא בהתקנות","הקמת משרד צריכה להתחיל בשותפים, בלקוחות ובעבודה המקצועית. פאלמה נבנית כדי להקל על הקמת מרחב עבודה משותף, בהדרגה ובהרשאות מתאימות."],
    ["תיק אינו תיקייה","כל שיחה, טיוטה, משימה ומועד הם חלק מאותו עניין משפטי. סביבת עבודה שנבנית סביב התיק חוסכת את הצורך להרכיב מחדש את ההקשר בכל כלי."],
    ["המערכת צריכה להשאיר לכם אפשרות בחירה","המידע שלכם צריך להישאר שלכם. ייצוא, מעבר בין מערכות וחיבור לכלים אחרים הם חלק מכיוון המוצר, ויפורסמו כיכולות זמינות לאחר אימות."]],"home"),
   page("product","סביבת העבודה של פאלמה","הכירו את יכולות המוצר, מה ניתן לראות בדמו ומה עדיין נמצא בפיתוח.",[
    ["מקום אחד להקשר המקצועי","המוצר מחבר בין ישויות המשרד בלי לערבב הרשאות או סוגי מידע. אפשר לבחון חלק מהתהליכים בסביבה סינתטית."],
    ["מה קיים היום","הדמו מציג מסכים ותהליכים לדוגמה. במקביל נבדקת גרסה מקומית המחוברת למסד נתונים עם חשבונות סינתטיים. שתיהן אינן סביבת ייצור."],
    ["מה עוד נדרש","חיבורי ייצור, ייבוא וייצוא מלאים, הנהלת חשבונות תקפה, מחקר משפטי חיצוני ותהליכי הטמעה מאומתים אינם מוצגים כיכולות זמינות."]],"product"),
   page("product/matters","תיקים ומסמכים","מקליטת תיק ועד למשימות, גרסאות מסמכים ושיתוף מבוקר.",[
    ["קליטת תיק","מטרת המוצר היא לאפשר הגדרת שדות ותהליך קליטה לפי סוג תיק, כך שהצוות יודע איזה מידע חסר ומה דורש בדיקה. בדמו מוצג תהליך קליטה סינתטי."],
    ["ניהול ההקשר","במקום לחפש את הגרסה הנכונה בתיקיות נפרדות, מרכזים את רשומות המסמכים והמשימות לצד התיק. הדמו מציג גרסאות והשוואה לדוגמה."],
    ["שיתוף מכוון","הרשאה לחברות במשרד נפרדת מהרשאה לתיק ומגישה לקבצים. גרסת הפיתוח המקומית כוללת בדיקות הרשאות; אין בכך אישור לאבטחת ייצור."]]),
   page("product/time","הזמן במשרד אינו רק יומן","ארבע שכבות זמן משפטי, לצד שעות עבודה ושעות לחיוב.",[
    ["יומן וזמינות","פגישות ודיונים מסייעים בתכנון יום העבודה."],
    ["מועד משפטי","תאריך מחייב דורש מקור, בסיס חישוב ואימות אנושי. תאריך ביומן אינו בהכרח מועד משפטי."],
    ["כרונולוגיה עובדתית","אירועים, מסמכים ועדויות מסייעים להבין מה קרה ומתי. יש להפריד עובדה מאומדן."],
    ["מועדי רשויות ושעות עבודה","לרשויות עשויים להיות כללים שונים. שעות עבודה וחיוב הן שכבה תפעולית נוספת, נפרדת ממועד מחייב. הדמו מדגים את ההבחנות, לא מחשב מועדים מחייבים."]]),
   page("product/finance","מהעבודה שבוצעה לתהליך החיוב","היכרות עם כיוון תהליכי הזמן והכספים, ללא ביצוע עסקאות בדמו.",[
    ["רישום שעות","תכנון המוצר כולל תיעוד עבודה לפי תיק, הבחנה בין עבודה לחיוב ושעות שאינן לחיוב, ובקרה לפני חיוב."],
    ["מעקב הכנסות והוצאות","הדמו מדגים קטגוריות ותהליכי עבודה. אין בו סליקה, חשבוניות תקפות או דיווח לרשות המסים."],
    ["תהליכים חשבונאיים","חיבור לשירותים חיצוניים והפקת מסמכים תקפים יפורסמו רק לאחר אימות טכני ורגולטורי."]]),
   page("product/sheilta","שאילתא: להתחיל מהשאלה","היכרות עם חיפוש, פעולות ותוצרים בתוך סביבת העבודה.",[
    ["למצוא בלי להכיר כל תפריט","שאילתא מיועדת לאפשר חיפוש והגעה לפעולות בהקשר המקצועי. הדמו משתמש בנתונים מדומים ובכללים מקומיים."],
    ["לבדוק לפני שמבצעים","פעולות בעלות השפעה דורשות הקשר ואישור מתאימים. תשובה או הצעה אינן הרשאה לבצע שינוי."],
    ["מחקר משפטי","חיבור למקורות מחקר חיצוניים הוא כיוון פיתוח. בדמו אין מנוע מחקר משפטי חיצוני או ייעוץ משפטי."]]),
   page("knowledge","מרכז הידע לניהול משרד עורכי דין","מדריכים מעשיים להקמת משרד, ניהול זמן ומעבר בין מערכות.",[
    ["להתחיל מהעבודה עצמה","המדריכים עוסקים בתהליכי עבודה ולא רק בכפתורים. הם אינם מחליפים בדיקה משפטית, חשבונאית או רגולטורית מתאימה."]],"knowledge"),
   page("guides/start-a-firm","איך לתכנן הקמת משרד עורכי דין","רשימת נושאים תפעולית להקמת משרד או שותפות עורכי דין.",[
    ["לפני פתיחת סביבת העבודה","הגדירו תחומי פעילות, תפקידים, אחריות למידע ושיטת מתן שירות. הכינו רשימת חובות מקצועיות, חשבונאיות ורגולטוריות לבדיקה עם בעלי מקצוע."],
    ["תיקים ולקוחות","בחרו שדות קליטה, מנגנון בדיקת ניגוד עניינים, מבנה מסמכים, הרשאות וכללי גיבוי."],
    ["שגרת עבודה","קבעו מי בודק מועדים, כיצד נרשמות שעות וכיצד מתעדים משימות והחלטות."],
    ["מעבר מבוקר","התחילו עם מידע לדוגמה. בדקו ייצוא, שחזור והרשאות לפני העברת נתונים. המדריך אינו רשימת דרישות משפטיות ממצה."]]),
   page("guides/legal-time","ארבע שכבות הזמן במשרד עורכי דין","ההבדל בין יומן, מועדים משפטיים, כרונולוגיה ומועדי רשויות.",[
    ["יומן וזמינות","פגישות, דיונים וזמינות משמשים לתכנון העבודה."],["מועדים משפטיים","תעדו מקור, בסיס חישוב ובקרה אנושית. אל תסיקו מועד מחייב מפגישה ביומן."],["כרונולוגיה עובדתית","תעדו מקור ותאריך והבחינו בין עובדה לאומדן."],["מועדי רשויות","בדקו את הכללים הרלוונטיים לכל רשות. המדריך אינו מחשבון מועדים או ייעוץ משפטי."]]),
   page("guides/migration","מעבר בין מערכות בלי לאבד את ההקשר","שאלות שכדאי לבדוק לפני העברת תיקים, מסמכים ונתוני משרד.",[
    ["מיפוי לפני ייבוא","זהו מה ניתן לייצא, אילו שדות קיימים, מהו מקור האמת ואילו קשרים בין לקוחות ותיקים חשוב לשמור."],
    ["הרשאות לפני נתונים","מפו למי מותר לראות כל תיק ומסמך, מי מוסמך להורות על העברה ומהן מגבלות השמירה."],
    ["בדיקת דוגמה ושחזור","השתמשו במידע סינתטי לבדיקת התהליך. השוו מספרי רשומות, קשרים, קבצים ויכולת שחזור לפני אישור העברה."],
    ["גם יציאה היא חלק מהבחירה","בדקו פורמטים, תיעוד, אחריות ועלויות יציאה. יכולות המעבר המלאות של פאלמה עדיין בפיתוח."]]),
   page("trust","אמון, הרשאות ובעלות על המידע","מה פאלמה מתכננת, מה נבדק בסביבת פיתוח ומה עדיין אינו זמין.",[
    ["לא כל חבר משרד רואה כל תיק","עקרון התכנון מפריד בין זהות, חברות במשרד, הרשאה לתיק וגישה למסמך. בדיקות הפיתוח אינן תחליף לבדיקת אבטחת ייצור."],
    ["המידע שלכם","ייצוא, מעבר מבוקר והמשך עבודה עם כלים אחרים הם עקרונות מוצר. נפרסם יכולות ותנאים לאחר אימות, ולא נבטיח אפשרויות שעדיין אינן פעילות."],
    ["סביבת ההתנסות","אין להזין מידע אישי או משפטי אמיתי. האתר הנוכחי אינו מפעיל מעקב שיווקי או טופס איסוף פרטים."]],
    "trust"),
   page("about","למה פאלמה","המטרה: להפוך הקמה וניהול של משרד עורכי דין לפעולות מקצועיות, לא לפרויקט מערכות.",[
    ["העבודה קודמת למערכת","הטכנולוגיה צריכה לתמוך בהחלטות המקצועיות, לא להכתיב את אופן העבודה."],
    ["בחירה, לא נעילה","המטרה היא להפחית תלות בכלי יחיד ולאפשר לעורכי דין לבחור כיצד לארגן את העבודה שלהם."],
    ["בונים בהדרגה","השם הוא פאלמה, Palma. המוצר נמצא בפיתוח, וסביבת ההתנסות פתוחה להיכרות עם הכיוון. אין עדיין הרשמה לייצור."]])
  ]
 },
 en:{
  lang:"en",dir:"ltr",brand:"Palma",nav:"Main navigation",skip:"Skip to content",demo:"Explore Palma",home:"Home",product:"Product",knowledge:"Knowledge",about:"About",trust:"Trust and transparency",other:"עברית",preview:"Website preview. The demo contains illustrative data only.",
  heroTitle:"More law. Less admin.",
  heroText:"Matters, documents, people, time and finances. Palma is being built to bring everything that moves your practice forward into one workspace.",
  heroIntro:"A new workspace for legal professionals",explore:"Discover the product",demoNote:"Explore the demo freely. No account or real client information required.",journeyIntro:"Start with a task you already know from your working day.",capabilityIntro:"From opening a matter to the end of the working day, everything starts with the professional context.",valueTitle:"Your practice. Your way.",closingKicker:"Your first step",specimenKicker:"Your working day",specimenContext:"Sample matter",specimenNow:"On the agenda",specimenOpen:"Explore the workspace",
  specimen:{caption:"Illustrative workflow, not a screenshot",title:"One matter. One working day.",matter:"Levy | Lease agreement (example)",rows:[["09:00","Client meeting","Calendar","appointment"],["11:30","Review the draft agreement","Task","work"],["15:00","Check the filing deadline","Date to verify","deadline"]],foot:"Documents, tasks and dates stay in the context of the same matter."},
  audienceTitle:"Every firm starts somewhere different.",
  audiences:[["Solo practitioners","Start with a structured way to work, without managing infrastructure or designing every process from scratch."],["Partners and small firms","Create a shared workspace and decide who can see what, without giving up professional independence."],["Growing firms","Add people and processes deliberately, with clear responsibilities and records."]],
  pathTitle:"See what your working day could look like.",
  journeys:[["Open a matter","Explore synthetic intake, tasks and documents.","product/matters"],["Plan a working day","See how calendars, deadlines and work hours differ.","product/time"],["Search and Sheilta","Explore search and actions in context.","product/sheilta"]],
  capabilitiesTitle:"Everything that moves your practice forward.",
  capabilities:[["Matters and documents","Keep the professional context together","product/matters"],["Time","Calendar, deadlines and chronology","product/time"],["Finance","From time records to billing workflows","product/finance"],["Sheilta","Search and actions in natural language","product/sheilta"],["People and permissions","Office membership is not matter access","trust"],["Moving between systems","Plan for ownership and a controlled exit","guides/migration"]],
  faqTitle:"Before you start",
  faqs:[["Is Palma ready for real client work?","Not yet. This website presents the product direction and a synthetic demo. Do not enter real client or matter information."],["Do I need to install software to try it?","No. The demo runs in a browser. Native applications and production terms will be announced after verification."],["How much does it cost?","Pricing and service plans have not been published. The demo has no purchases, charges or commitments."],["Can I move information from another system?","Complete import and export are product goals. Verify export capabilities, access and recovery before a real migration."],["Does Sheilta perform legal research?","The demo illustrates search and actions with synthetic data and local rules. It has no live external legal research engine."]],
  closingTitle:"Get to know Palma through the work itself.",closingText:"Open the demo, explore a sample matter and see whether the approach suits your practice.",footer:"Palma | Legal workspace in development",
  pages:[
   page("","More law. Less admin.","Palma is a legal workspace in development for law firms in Israel. Explore matters, people, documents, time and finance in a synthetic demo.",[
    ["A firm starts with people, not installations","Two lawyers deciding to work together should not have to begin by selecting servers, designing IT processes and connecting systems. Palma aims to support a shared workspace that can be established gradually, with appropriate permissions. Professional and accounting obligations still apply."],
    ["A matter is more than a folder","A client conversation, draft, task, date and hour of work can all belong to the same legal matter. Palma is designed around that context rather than asking you to reconstruct it across tools."],
    ["Keep the freedom to choose","Portability, export and working with other tools are product goals. We will not present a capability as available until it has been verified."]],"home"),
   page("product","The Palma workspace","Explore product capabilities, what the demo shows and what is still in development.",[
    ["One professional context","The product connects office entities without conflating access permissions or types of information. Some workflows can be explored with synthetic data."],
    ["What exists today","The demo presents illustrative screens and workflows. A local database-connected development version is also tested with synthetic accounts. Neither is a production environment."],
    ["What remains","Production connections, complete import and export, valid accounting, external legal research and verified onboarding are not presented as available."]],"product"),
   page("product/matters","Matters and documents","From matter intake to tasks, document versions and controlled sharing.",[
    ["Matter intake","The product aims to support intake fields and workflows tailored to matter types, making missing information and required checks clear. The demo illustrates synthetic intake."],["Keep context","Bring document records and tasks into the matter instead of searching separate folders. The demo shows example versions and comparisons."],["Deliberate sharing","Office membership, matter permission and file access are distinct. The local development version includes access checks, not production security certification."]]),
   page("product/time","Legal time is more than a calendar","Four dimensions of legal time, alongside work and billable hours.",[
    ["Calendar and availability","Meetings and hearings support planning."],["Legal deadlines","Binding dates require a source, calculation basis and human verification. A calendar entry is not necessarily a legal deadline."],["Factual chronology","Events, documents and evidence help establish what happened and when. Distinguish facts from estimates."],["Authority dates and work time","Authorities may have different rules. Work and billing hours are a separate operational dimension. The demo illustrates distinctions, not binding deadline calculations."]]),
   page("product/finance","From work performed to billing workflows","Explore time and finance workflows without carrying out transactions in the demo.",[
    ["Time records","The design covers work by matter, billable and non-billable time and review before charging."],["Income and expenses","The demo illustrates categories and workflows. It does not issue valid tax invoices, process payments or report to tax authorities."],["Accounting workflows","External connections and valid document issuance will be announced after technical and regulatory verification."]]),
   page("product/sheilta","Sheilta: start with a question","Explore contextual search, actions and work products.",[
    ["Find without learning every menu","Sheilta is intended to help users find information and actions in context. The demo uses synthetic data and local rules."],["Review before acting","Actions with consequences require appropriate context and approval. A suggestion is not authorization to make a change."],["Legal research","External research sources are a development direction. The demo provides no live external legal research or legal advice."]]),
   page("knowledge","Knowledge for legal practice management","Practical guides for establishing a firm, managing time and moving between systems.",[
    ["Start with the work","These guides focus on workflows rather than interface instructions. They do not replace appropriate legal, accounting or regulatory review."]],"knowledge"),
   page("guides/start-a-firm","Planning a law firm","An operational checklist for establishing a practice or partnership.",[
    ["Before opening a workspace","Define practice areas, roles, information responsibilities and service expectations. Verify professional, accounting and regulatory obligations with qualified advisers."],["Matters and clients","Plan intake fields, conflict checks, document organization, permissions and backups."],["Work routines","Decide who reviews deadlines, how time is recorded and how tasks and decisions are documented."],["Controlled migration","Use sample information first. Verify export, recovery and permissions before moving data. This is not an exhaustive legal checklist."]]),
   page("guides/legal-time","Four dimensions of legal time","Separate calendar availability, legal deadlines, factual chronology and authority dates.",[
    ["Calendar and availability","Appointments, hearings and availability support planning."],["Legal deadlines","Record authoritative sources, calculation basis and human review. Do not infer a binding date from a meeting."],["Factual chronology","Record sources and distinguish facts from estimates."],["Authority dates","Check the applicable rules for each authority. This guide is not a deadline calculator or legal advice."]]),
   page("guides/migration","Moving systems without losing context","Questions to ask before transferring matters, documents and office data.",[
    ["Map before importing","Identify available exports, fields, authoritative records and relationships between clients and matters."],["Permissions before data","Map access, authority to transfer and retention restrictions."],["Sample and restore","Use synthetic data to test the process. Compare record counts, relationships, files and recovery before approving a transfer."],["Leaving is part of choosing","Review formats, documentation, responsibility and exit costs. Palma's complete migration capabilities are still in development."]]),
   page("trust","Trust, permissions and data ownership","What Palma aims to deliver, what is tested in development and what is not available yet.",[
    ["Not every office member sees every matter","The design separates identity, office membership, matter permissions and document access. Development tests are not production security certification."],["Your information","Export, controlled migration and working with other tools are product principles. Capabilities and terms will be published after verification."],["The demo","Do not enter real personal or legal data. This website currently has no marketing tracking or lead collection form."]],"trust"),
   page("about","Why Palma","Make starting and running a law firm a professional task, not a systems project.",[
    ["Work comes first","Technology should support professional decisions, not dictate how you work."],["Choice, not lock-in","The aim is to reduce dependency on any single tool and let lawyers choose how to organize their work."],["Building gradually","The product name is Palma. It is in development, and the demo offers an introduction to its direction, not production registration."]])
  ]
 }
};

export {clusters};
for(const [lang,l] of Object.entries(locales))l.pages.push(...knowledgePages(lang));
