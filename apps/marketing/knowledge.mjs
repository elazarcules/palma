// Original bilingual editorial drafts. No statutory calculations, product availability claims, or external endorsements.
// Each record: slug, cluster, product route, Hebrew [title, answer, three sections, checklist], English equivalent.
export const clusters={
 office:{he:"הקמת משרד ותפעול",en:"Starting and running a firm"},
 matters:{he:"תיקים, לקוחות ומסמכים",en:"Matters, clients and documents"},
 time:{he:"זמן, מועדים וכספים",en:"Time, deadlines and finance"},
 trust:{he:"אבטחה, פרטיות ומעבר מערכות",en:"Security, privacy and migration"},
 digital:{he:"טכנולוגיה, AI וצמיחה מקצועית",en:"Technology, AI and practice growth"}
};
const records=[
["solo-practice","office","product",[
"ניהול משרד עורכי דין עצמאי: מה צריך להכין?",
"משרד עצמאי צריך שיטת קליטת תיקים, מקום מוסכם למסמכים, יומן מועדים, רישום זמן וכספים, וגיבוי שניתן לשחזר. בנו תחילה תהליך פשוט ורק אחר כך בחרו כלים.",
["יום עבודה ראשון","מפו כיצד פנייה הופכת ללקוח, כיצד נפתח תיק ומי אחראי להשלמת המידע. הגדירו מספר תיק יציב, כתובת לפניות ומקום מוסכם לשמירת מסמכים."],
["שגרה שבועית","הפרידו בין משימות לביצוע, מועדים משפטיים לבדיקה וגבייה. הקדישו זמן מוגדר לסגירת קצוות כדי שלא תצטרכו להיזכר בעבודה לפי הודעות שנשלחו."],
["דוגמה","בתיק חוזה שכירות, תעדו את הפנייה, את הגרסה שנשלחה, את המועד לשיחה ואת הזמן שהושקע. גם בלי עובדים, קשר בין הרשומות חוסך חיפוש חוזר."],
["הגדירו מקום מרכזי לרשומות","קבעו שיטת מספור","בדקו הרשאות וגיבוי","אמתו חובות מקצועיות וחשבונאיות מול בעלי מקצוע"]
],[
"How to organize a solo law practice",
"A solo practice needs a matter intake routine, an agreed document location, deadline tracking, time and financial records, and recoverable backups. Start with a simple workflow before selecting tools.",
["The first working day","Map how an enquiry becomes a client, how a matter is opened and who completes missing information. Establish stable matter identifiers and a designated communication channel."],
["A weekly routine","Separate work tasks, deadlines requiring review and collections. Reserve time to reconcile unfinished work rather than reconstructing it from sent messages."],
["Example","For a lease review, record the enquiry, the version sent, the next client call and the time spent. Linked records remain useful even when one person runs the practice."],
["Choose a system of record","Define matter numbering","Test access and backup","Verify professional and accounting obligations with qualified advisers"]
]],
["law-firm-partnership","office","product",[
"איך לארגן סביבת עבודה לשותפות עורכי דין?",
"שותפות צריכה הסכמה על חלוקת אחריות, ניהול לקוחות, גישה לתיקים, כספים והמשכיות במקרה של שינוי בהרכב. חברות בשותפות אינה בהכרח הרשאה לכל מסמך.",
["הפרדת אחריות","כתבו מי מאשר פתיחת תיק, מי מטפל בפניות, מי עוקב אחר גבייה ומי אחראי לבדיקת מועדים. הגדירו ממלא מקום כאשר אדם אינו זמין."],
["הפרדת מידע","הבדילו בין פרטי המשרד, מידע של לקוח, תיקים משותפים ותיקים מוגבלים. בדקו גם כיצד ניתן למסור אחריות בלי לחשוף תוכן שאינו נדרש."],
["דוגמה","שותף א מטפל בליטיגציה ושותף ב בחוזים. שניהם צריכים לדעת מי אחראי על תפעול המשרד, אך גישה לתיק מסוים נקבעת לפי צורך והרשאה."],
["מפו תפקידים","הסכימו על הרשאות","קבעו תהליך הצטרפות ועזיבה","בדקו את ההסכמות המקצועיות והמשפטיות בנפרד"]
],[
"How to organize a law firm partnership",
"Partners need an agreement on responsibilities, clients, matter access, finances and continuity when membership changes. Partnership membership need not mean access to every document.",
["Allocate responsibility","Specify who approves matter opening, handles enquiries, monitors collections and reviews deadlines. Nominate a substitute for absences."],
["Separate information","Distinguish office information, client records, shared matters and restricted matters. Plan how to transfer responsibility without unnecessarily revealing content."],
["Example","One partner handles litigation and another contracts. Both need operational responsibilities to be clear, while access to a particular matter follows authorization and need."],
["Map roles","Agree access rules","Plan joining and departure","Review professional and legal agreements separately"]
]],
["office-onboarding","office","trust",[
"קליטת עובד חדש במשרד עורכי דין: צ'קליסט תפעולי",
"קליטה טובה מתחילה בזהות מאומתת, תפקיד מוגדר, הרשאות לפי צורך והדרכה על שגרת העבודה. אין להעתיק באופן אוטומטי את כל הרשאות העובד הקודם.",
["לפני יום ההתחלה","הכינו חשבון אישי, אמצעי אימות, ציוד, איש קשר להדרכה ורשימת משימות. הפרידו בין הרשאות ניהול משרד להרשאות לתיקים."],
["בשבוע הראשון","הדריכו על פתיחת תיק, תיעוד שיחות, זיהוי הגרסה האחרונה, בדיקת מועדים ודיווח אירוע חריג. השתמשו בתיק סינתטי לפני חשיפה למידע אמיתי."],
["בדיקת קבלה","ודאו שהעובד יכול לבצע משימה שהוגדרה לו, אך אינו רואה תיק שאינו משויך אליו. תעדו מי אישר את ההרשאות ומתי נדרשת בדיקה חוזרת."],
["חשבון אישי ואימות","הקצאת תיקים מפורשת","תרגול סינתטי","בדיקת הרשאות לאחר הקליטה"]
],[
"Law firm employee onboarding checklist",
"Good onboarding begins with verified identity, a defined role, need-based permissions and workflow training. Do not automatically clone a former employee's access.",
["Before the first day","Prepare an individual account, authentication method, equipment, trainer and task list. Distinguish administrative privileges from matter access."],
["During the first week","Teach matter opening, call records, version identification, deadline review and incident reporting. Use a synthetic matter before exposing real information."],
["Acceptance check","Confirm the employee can complete an assigned task but cannot see an unrelated restricted matter. Record the approver and the next access review."],
["Individual account and authentication","Explicit matter assignments","Synthetic training","Post-onboarding access review"]
]],
["office-offboarding","office","trust",[
"עזיבת עובד במשרד עורכי דין: איך לשמור על רציפות?",
"עזיבה מסודרת כוללת העברת אחריות, ביטול גישה, תיעוד מצב תיקים ושמירת מידע בהתאם לכללים החלים. ביטול חשבון לבדו אינו תהליך העברת עבודה.",
["הכנה","מפו משימות פתוחות, מועדים שדורשים אימות, מסמכים בטיפול והתחייבויות ללקוחות. מנו אחראי חלופי והגבילו את המידע המועבר למה שנחוץ."],
["ביום העזיבה","בטלו סשנים והרשאות לפי מדיניות המשרד, החזירו ציוד ובדקו חיבורים חיצוניים. אל תשתמשו בחשבון משותף כדי לעקוף את התהליך."],
["לאחר העזיבה","בדקו שהאחראי החדש רואה את מה שנדרש ושגישה ישנה אינה פועלת. שמרו תיעוד של הפעולות והימנעו ממחיקה בלתי מבוקרת של רשומות."],
["רשימת אחריות ומועדים","ביטול סשנים וחיבורים","בדיקת גישה מחדש","הכרעת שמירה ומחיקה מוסמכת"]
],[
"Law firm offboarding without losing continuity",
"Offboarding covers reassignment, access revocation, matter status and appropriate record retention. Disabling an account alone does not transfer work.",
["Prepare","Map open tasks, dates needing review, documents in progress and client commitments. Assign replacements and limit transferred information to what is needed."],
["On departure","Revoke sessions and access according to firm policy, recover equipment and check external integrations. Do not bypass the process through shared accounts."],
["After departure","Verify the new assignee can see necessary records and old access no longer works. Record changes and avoid uncontrolled deletion."],
["List responsibilities and deadlines","Revoke sessions and integrations","Retest access","Obtain authorized retention decisions"]
]],
["office-weekly-review","office","product/time",[
"ישיבת סטטוס שבועית במשרד עורכי דין: מה בודקים?",
"ישיבה שבועית יעילה עוסקת בחריגים: תיקים ללא אחראי, משימות חסומות, מועדים שטרם אומתו, עבודה שלא נרשמה וחיובים שמחכים לבקרה. לא צריך לעבור על כל תיק מחדש.",
["לפני הישיבה","הכינו רשימה לפי אחראי ותאריך, עם מצב עדכני ומקור המידע. הגדירו אילו תיקים מותר למשתתפים לראות והציגו מידע מצומצם במידת הצורך."],
["במהלך הישיבה","לכל חריג קבעו פעולה, אחראי ותאריך בדיקה. אל תבלבלו בין תאריך פנימי לביצוע משימה לבין מועד משפטי מחייב."],
["לאחר הישיבה","השוו את ההחלטות לרשומות בשבוע הבא. מדדו כמה חריגים נסגרו וכמה חזרו, במקום להסתפק בכמות משימות שסומנו כבוצעו."],
["הכינו רשימת חריגים","הקצו אחראי ותאריך","שמרו על הרשאות","בדקו החלטות מהשבוע שעבר"]
],[
"A practical weekly law firm review",
"An effective weekly review focuses on exceptions: unassigned matters, blocked tasks, unverified deadlines, unrecorded work and billing awaiting review. It need not revisit every matter.",
["Before the meeting","Prepare a current list by owner and date with traceable records. Limit information to what attendees are authorized to see."],
["During the meeting","For each exception, assign an action, owner and review date. Do not confuse internal task due dates with binding legal deadlines."],
["After the meeting","Compare decisions with records the following week. Track resolved and recurring exceptions rather than only completed task counts."],
["Prepare exceptions","Assign owners and dates","Respect access boundaries","Review previous decisions"]
]],
["office-process-template","office","product/matters",[
"איך בונים נוהל עבודה למשרד עורכי דין?",
"נוהל שימושי מתאר טריגר, אחריות, קלט, פעולות, תוצאה ובקרות. הוא קצר מספיק לשימוש בזמן עבודה ומאפשר התאמה לסוגי תיקים שונים.",
["בחירת תהליך","התחילו בפעולה שחוזרת לעיתים קרובות, כגון קליטת תיק חדש או שליחת טיוטה. ראיינו את מי שמבצע אותה וזיהו שלבים שבהם העבודה נעצרת."],
["כתיבת הנוהל","הגדירו אילו שדות דרושים, אילו חריגים קיימים, מי מאשר ומתי הפעולה נחשבת סגורה. השתמשו במזהה גרסה ובתאריך סקירה."],
["בדיקה","העבירו תיק דוגמה בתהליך עם עובד שלא כתב אותו. אם הוא צריך לשאול שוב ושוב מה לעשות, עדכנו את הנוהל במקום להוסיף עוד מסכי הסבר."],
["טריגר וקלט","אחראי ותוצאה","מסלול חריגים","גרסה ובדיקה חוזרת"]
],[
"How to create a law firm workflow procedure",
"A usable procedure defines its trigger, owner, inputs, actions, outcome and controls. It should be short enough to consult during work and adaptable by matter type.",
["Choose a process","Start with a recurring action such as matter intake or sending a draft. Ask the people doing it where work stalls."],
["Write the procedure","Specify required fields, exceptions, approvals and completion criteria. Use a version identifier and review date."],
["Test it","Run a synthetic matter through the procedure with someone who did not write it. If they repeatedly need clarification, revise the procedure."],
["Trigger and inputs","Owner and outcome","Exception path","Version and review"]
]],
["matter-intake-checklist","matters","product/matters",[
"קליטת תיק חדש במשרד עורכי דין: אילו פרטים לאסוף?",
"קליטת תיק צריכה לזהות לקוח ועניין, להגדיר אחראי, לתעד מקור פנייה וצרכים ראשוניים, ולהשאיר מקום לבדיקות נדרשות לפני תחילת טיפול. אין לאסוף מידע שאינו נחוץ.",
["מינימום שימושי","הגדירו שדות כגון מזהה תיק, סוג עניין, צדדים, פרטי קשר נחוצים, מצב קליטה, אחראי ומקור מסמכים. סמנו שדות חסרים במקום להמציא ערכים."],
["בקרות","לפני שינוי מצב לקליטה מלאה, תעדו בדיקות נדרשות לפי סוג העניין. ניגוד עניינים, התחייבויות ומועדים מצריכים החלטה מקצועית מתאימה."],
["דוגמה","בתיק שכירות ניתן להבחין בין כתובת הנכס, צדדים, מסמכים שהתקבלו ותאריך יעד פנימי. אין להפוך תאריך שצוין בשיחה למועד משפטי מאומת."],
["מזהה ואחראי","צדדים ופרטי קשר נחוצים","מסמכים ומקורם","בדיקות והחלטת קבלה"]
],[
"New legal matter intake checklist",
"Intake should identify the client and matter, assign responsibility, record initial needs and leave room for required checks before work begins. Avoid collecting unnecessary information.",
["Minimum useful fields","Include a matter ID, type, parties, necessary contact information, intake status, owner and document sources. Mark missing fields rather than inventing values."],
["Controls","Before marking intake complete, document applicable checks. Conflicts, engagement commitments and legal deadlines require appropriate professional decisions."],
["Example","For a lease matter, distinguish the property address, parties, received documents and internal target date. A date mentioned on a call is not a verified legal deadline."],
["Identifier and owner","Parties and necessary contacts","Documents and provenance","Checks and acceptance decision"]
]],
["matter-type-templates","matters","product/matters",[
"תבניות לפי סוג תיק: איך לתכנן טופס קליטה מותאם?",
"טופס מותאם לסוג תיק משלב שדות בסיס משותפים עם שדות ייעודיים להליך. כך אפשר להפחית הקלדה כפולה בלי לכפות מבנה זהה על כל תחום משפטי.",
["בסיס משותף","שמרו מזהה תיק, לקוח, סוג, אחראי ומצב. לכל שדה ייעודי תנו מזהה יציב, סוג ערך והסבר האם הוא חובה או אופציונלי."],
["התאמה לתחום","תיק מקרקעין עשוי להזדקק לפרטי נכס; תיק סכסוך מסחרי לרשימת צדדים ואירועים. אל תדרשו שדה שאין לו שימוש מוגדר בתהליך."],
["גרסאות","כאשר משנים תבנית, החליטו מה קורה לתיקים קיימים. שמרו את משמעות השדות הישנים, תעדו מיפוי ובדקו ייצוא לפני הסבה."],
["שדות ליבה","שדות ייעודיים לפי צורך","מזהים וגרסאות","תרגול קליטה וייצוא"]
],[
"Matter type templates and customized intake forms",
"A matter-specific intake form combines shared core fields with fields relevant to a particular workflow. This reduces duplicate entry without forcing every practice area into one structure.",
["Shared core","Keep matter ID, client, type, owner and status. Give each custom field a stable identifier, value type and required or optional status."],
["Adapt to practice","A property matter may need property details; a commercial dispute may need parties and events. Do not require a field without a defined use."],
["Versions","When a template changes, decide what happens to existing matters. Preserve old field meaning, document mapping and test export before migration."],
["Core fields","Purposeful custom fields","Identifiers and versions","Intake and export rehearsal"]
]],
["conflict-check-workflow","matters","trust",[
"בדיקת ניגוד עניינים במשרד: איך לארגן את התהליך?",
"בדיקת ניגוד עניינים היא החלטה מקצועית, לא תוצאת חיפוש אוטומטית. תהליך תפעולי יכול לסייע באיתור צדדים קשורים, תיעוד הבדיקה והפניית חריגים לבדיקה מוסמכת.",
["לפני הבדיקה","מפו שמות וצורות כתיב, צדדים רלוונטיים וקשרים שנמסרו באופן מורשה. הגדירו מי רשאי לבצע חיפוש ומה ניתן להציג בלי לחשוף תוכן תיק."],
["תוצאה אינה הכרעה","התאמת שם יכולה להיות מקרית, והיעדר התאמה אינו מוכיח היעדר ניגוד. תעדו מה נבדק, אילו מקורות נבדקו ומי הכריע."],
["דוגמה","שתי חברות עם שמות דומים דורשות בירור זהות לפני החלטה. אין לפתוח מסמכים מוגבלים רק כדי לזהות אם קיימת התאמה."],
["מיפוי זהויות מורשה","חיפוש והרשאות","סקירה אנושית של התאמות","תיעוד החלטה לפי הנהלים החלים"]
],[
"Organizing a law firm conflict-check workflow",
"A conflict check is a professional decision, not an automated search result. An operational workflow can assist in locating related parties, documenting checks and escalating exceptions.",
["Before checking","Map authorized names, spelling variants and relevant relationships. Define who can search and what can be shown without exposing matter content."],
["A match is not a decision","Names may coincide, and no match does not prove absence of conflict. Record what was checked, sources used and the authorized decision-maker."],
["Example","Two companies with similar names need identity clarification. Do not open restricted documents simply to determine whether a match exists."],
["Authorized identity mapping","Search and access boundaries","Human review","Decision records under applicable procedures"]
]],
["document-version-control","matters","product/matters",[
"ניהול גרסאות מסמכים משפטיים: איך למנוע שליחת טיוטה שגויה?",
"ניהול גרסאות דורש מזהה מסמך יציב, גרסאות נפרדות, שיוך לתיק ומצב שמבהיר מה נבדק ומה נשלח. שם קובץ כמו final-final אינו תהליך בקרה.",
["מקור וגרסה","שמרו את המסמך המקורי ואת גרסאותיו כמופעים נפרדים. תעדו מי העלה או ערך, מתי ומה היה הבסיס לגרסה הבאה."],
["לפני שליחה","בדקו את הגרסה שנבחרה, הנמען, הרשאות והאם הערות פנימיות צריכות להישאר בקובץ. השוואה אוטומטית מסייעת, אך אינה מחליפה בדיקה מקצועית."],
["דוגמה","טיוטה 3 הועברה ללקוח, וטיוטה 4 כוללת תיקון פנימי שלא אושר. סימון מצב וגרסה מונע הנחה שהקובץ החדש ביותר תמיד מוכן לשליחה."],
["מזהה יציב","גרסאות מקור נפרדות","אישור לפני שליחה","יכולת שחזור"]
],[
"Legal document version control: avoid sending the wrong draft",
"Version control needs a stable document ID, separate versions, matter context and a status showing what was reviewed or sent. A filename such as final-final is not a control process.",
["Originals and versions","Keep the original and each version separately. Record who uploaded or edited it, when and which version was the basis of the next."],
["Before sending","Check the selected version, recipients, permissions and whether internal comments should remain. Automated comparison helps but does not replace professional review."],
["Example","Draft 3 was sent to the client; draft 4 contains an unapproved internal change. Version and status prevent treating the newest file as necessarily ready to send."],
["Stable ID","Separate original versions","Approval before sending","Recovery capability"]
]],
["matter-closure","matters","product/matters",[
"סגירת תיק משפטי: צ'קליסט לפני ארכוב",
"סגירת תיק אינה רק שינוי סטטוס. בדקו אחריות שנותרה, מסמכים, כספים, הודעות, הרשאות, שמירה ויכולת איתור עתידית. אל תמחקו אוטומטית מידע בסיום הטיפול.",
["סיום העבודה","מפו פעולות פתוחות ומועדים עתידיים. תעדו את ההחלטה לסגור את התיק ואת ההתחייבויות שנותרו, אם ישנן."],
["ארגון הרשומות","זהו מסמכי מקור, גרסאות שנמסרו, אישורים ותכתובות רלוונטיות. צמצמו גישה לפי הצורך והסדירו שמירה בהתאם להנחיות החלות."],
["בדיקה עתידית","נסו למצוא תיק סגור באמצעות מזהה או חיפוש מורשה. ודאו שאפשר להבין מי סגר אותו, מה מצב החיוב והאם נדרש מעקב."],
["משימות ומועדים פתוחים","מצב מסמכים וחיוב","הרשאות ושמירה","יכולת איתור ושחזור"]
],[
"Closing a legal matter: archive checklist",
"Closing a matter is more than a status change. Review remaining responsibilities, documents, finances, communications, access, retention and future retrieval. Do not automatically delete records.",
["Complete the work","Map open actions and future dates. Record the closure decision and any remaining commitments."],
["Organize records","Identify originals, delivered versions, approvals and relevant communications. Reduce access where appropriate and apply applicable retention instructions."],
["Future retrieval","Try locating a closed matter by its ID or authorized search. Confirm the closer, billing status and any follow-up are understandable."],
["Open tasks and dates","Document and billing status","Access and retention","Retrieval and recovery"]
]],
["client-communication-records","matters","product/matters",[
"תיעוד תקשורת עם לקוחות במשרד עורכי דין",
"תיעוד תקשורת שימושי כולל מי פנה, באיזה הקשר, מה סוכם ומה הפעולה הבאה. אין צורך להעתיק כל תוכן לכל מקום; יש לשמור על מקור, הרשאות ומידתיות.",
["הקשר במקום פיזור","חברו הודעה או סיכום שיחה לתיק המתאים. תעדו מועד, משתתפים והסכמות רלוונטיות בלי להפוך תיבת דואר לרשימת משימות."],
["אחריות","כאשר לקוח מבקש פעולה, קבעו אחראי ותאריך פנימי. הבחינו בין בקשת לקוח, החלטה מקצועית והתחייבות שכבר ניתנה."],
["דוגמה","לקוח מתקשר בבקשה לשינוי חוזה. הסיכום מציין את הנושא, מי בודק את הנוסח ומתי מתוכננת תשובה, במקום להסתמך על זיכרון."],
["תיק ומקור","הסכמה או בקשה","אחראי ותאריך פנימי","גישה ושמירה לפי צורך"]
],[
"Recording client communications in a law firm",
"A useful communication record identifies who contacted the firm, the context, what was agreed and the next action. Avoid copying everything everywhere; preserve provenance and proportionate access.",
["Context rather than scatter","Link a message or call summary to the appropriate matter. Record time, participants and relevant commitments without turning an inbox into a task list."],
["Responsibility","When a client requests action, assign an owner and internal date. Distinguish requests, professional decisions and commitments already made."],
["Example","A client requests a contract revision by phone. The summary records the subject, reviewer and expected reply instead of relying on memory."],
["Matter and source","Request or agreement","Owner and internal date","Need-based access and retention"]
]],
["deadline-review","time","product/time",[
"איך מנהלים מועדים משפטיים בלי להתבלבל עם יומן רגיל?",
"מועד משפטי דורש מקור מוסמך, תאריך בסיס, שיטת חישוב ובדיקה אנושית. יומן מסייע בתכנון ובתזכורות, אך אינו קובע בפני עצמו את המועד המחייב.",
["רשומת מועד","תעדו את ההחלטה או המקור, תאריך קבלה או אירוע רלוונטי, בסיס החישוב, אחראי, מצב אימות ותאריך בדיקה."],
["שינויים","כאשר מתקבלת החלטה נוספת או מתברר פרט חדש, אל תדרסו את הרשומה הקודמת בלי תיעוד. שמרו את ההיסטוריה והעבירו לבדיקה מקצועית."],
["דוגמה","מייל המציין יעד להגשה עשוי להיות תזכורת פנימית בלבד. לפני סימונו כמועד מחייב יש לבדוק את המקור והכללים הרלוונטיים. המדריך אינו מחשבון מועדים."],
["מקור ובסיס","אחראי ומצב אימות","היסטוריית שינויים","תזכורת נפרדת מההכרעה"]
],[
"Managing legal deadlines separately from ordinary calendar events",
"A legal deadline requires an authoritative source, base date, calculation method and human review. A calendar supports reminders and planning but does not determine the binding deadline.",
["Deadline record","Record the source or decision, relevant receipt or event date, calculation basis, owner, verification status and review date."],
["Changes","When a later decision or new fact arrives, do not overwrite history without a record. Route the revised date for professional review."],
["Example","An email referring to a filing target may only be an internal reminder. Check source and applicable rules before marking it binding. This guide is not a deadline calculator."],
["Source and basis","Owner and verification status","Change history","Separate reminder from determination"]
]],
["factual-chronology","time","product/time",[
"כרונולוגיה עובדתית בתיק משפטי: איך לבנות ציר זמן?",
"כרונולוגיה עובדתית מציגה אירועים לפי זמן ומחברת כל טענה למקור. היא נבדלת מיומן, מרשימת משימות וממועדים משפטיים מחייבים.",
["מבנה אירוע","תעדו מה קרה, מי היה מעורב, מתי, היכן אם רלוונטי, ומה המקור. הבחינו בין תאריך מסמך לתאריך האירוע שהוא מתאר."],
["אי-ודאות","כאשר תאריך אינו ידוע, ציינו טווח או אי-ודאות במקום להקצות תאריך מדויק. שמרו גרסאות של תיאור כאשר מתווסף מידע סותר."],
["דוגמה","חוזה נחתם ב-10 במרץ והועבר בדואר ב-12 במרץ. שתי הרשומות נפרדות, והמקור של כל אחת מצורף באופן מורשה."],
["אירוע ומשתתפים","תאריך או טווח","מקור ומעמד הראיה","עדכון והיסטוריה"]
],[
"How to build a factual chronology for a legal matter",
"A factual chronology orders events and connects each account to its source. It differs from a calendar, task list and binding legal deadlines.",
["Event structure","Record what happened, who was involved, when, where if relevant and the source. Distinguish document dates from the events they describe."],
["Uncertainty","When a date is unknown, record a range or uncertainty rather than assigning false precision. Preserve revisions when conflicting information appears."],
["Example","An agreement was signed on March 10 and mailed on March 12. Keep separate events and link each to an authorized source."],
["Event and participants","Date or range","Source and evidence status","Revision history"]
]],
["lawyer-time-tracking","time","product/time",[
"רישום שעות עבודה לעורכי דין: איך להתחיל?",
"רישום שעות יעיל משייך פרק עבודה לתיק, לאחראי, לתיאור ולסיווג חיוב. עדיף לתעד סמוך לביצוע ולא לשחזר שבוע שלם מהזיכרון.",
["מה לרשום","שמרו תאריך, התחלה וסיום או משך, תיק, תיאור קצר וסיווג לחיוב או לא לחיוב. תיקון צריך להיות מתועד במקום להסתיר את הרישום הקודם."],
["בחירה במנגנון","שעון עבודה מתאים לפעולה רציפה, ורישום ידני מתאים לעבודה שכבר הסתיימה. הצעות אוטומטיות צריכות להיות שקופות ומאושרות, לא מעקב נסתר."],
["דוגמה","סקירת חוזה של 45 דקות ושיחת תיאום של 10 דקות עשויות להירשם בנפרד. ההכרעה אם הן לחיוב תלויה בהסכמה ובהקשר, לא בשעון עצמו."],
["תיק ותיאור","משך ותאריך","סיווג חיוב","בדיקת חפיפות ותיקונים"]
],[
"How lawyers can start tracking working time",
"Effective time records associate work with a matter, person, description and billing classification. Record near the time of work rather than reconstructing a week from memory.",
["What to record","Keep date, start and end or duration, matter, concise description and billing classification. Record corrections instead of concealing prior entries."],
["Choose the mechanism","A timer suits continuous work; manual entry suits completed work. Automated suggestions should be transparent and approved, not hidden monitoring."],
["Example","A 45-minute contract review and a 10-minute coordination call can be recorded separately. Whether either is billable depends on the agreement and context, not the timer."],
["Matter and description","Duration and date","Billing classification","Overlap and correction review"]
]],
["billable-hours","time","product/finance",[
"שעות לחיוב ושעות עבודה: מה ההבדל?",
"שעות עבודה הן הזמן שהושקע בעבודה. שעות לחיוב הן החלק שמותר או הוסכם לחייב בהתאם להתקשרות. סכום חיוב אינו נגזר אוטומטית מכל שעת עבודה.",
["סיווג","הפרידו טיפול בתיק, פעילות פנימית, הדרכה, שיווק ועבודה אחרת. גם בתוך תיק ייתכן זמן שאינו לחיוב לפי ההסכמה."],
["בקרת חיוב","תעדו תעריף מוסכם, מטבע, יחידת עיגול אם קיימת, חריגים ואישור. בדקו מה הוצג ללקוח לפני הפקת מסמך חיוב."],
["דוגמה מספרית","אם נרשמו 6 שעות עבודה, מתוכן 4 שעות לחיוב בתעריף מוסכם של 400 ש״ח לשעה, סכום הבסיס הוא 1,600 ש״ח לפני התאמות ומסים החלים. זהו תרגיל, לא מחיר מומלץ."],
["הסכם ותעריף","סיווג שעות","בדיקת חפיפות","אישור סכום ומסמכים"]
],[
"Billable hours versus working hours",
"Working hours are time spent on work. Billable hours are the portion chargeable under the applicable agreement. Not every hour worked automatically becomes a charge.",
["Classification","Separate matter work, internal operations, training, marketing and other activity. Even work within a matter may be non-billable."],
["Billing review","Record the agreed rate, currency, rounding rule if applicable, exceptions and approval. Check what was communicated before issuing a billing document."],
["Numerical example","If six hours were worked and four are billable at an agreed rate of ILS 400 per hour, the base amount is ILS 1,600 before applicable adjustments and taxes. This is an illustration, not a recommended fee."],
["Agreement and rate","Time classification","Overlap review","Amount and document approval"]
]],
["fixed-fee-hourly","time","product/finance",[
"שכר טרחה קבוע או שעתי: איך לתכנן את המעקב?",
"במודל שעתי עוקבים אחר שעות ותעריף מוסכם; במודל קבוע עוקבים אחר היקף העבודה, אבני דרך ושינויים בהיקף. בשניהם צריך להבחין בין הכנסה, חיוב ותשלום בפועל.",
["מודל שעתי","שמרו תעריפים והיסטוריית שינויים, רישומי זמן ובקרה לפני חיוב. אל תשנו תעריף על עבודה קודמת בלי בסיס מוסכם."],
["מודל קבוע","הגדירו מה כלול בהתקשרות, אילו תוצרים נדרשים ומהו תהליך שינוי היקף. רישום זמן פנימי יכול לסייע להבין עלויות גם כשהחיוב אינו שעתי."],
["דוגמה","הסכם בסכום קבוע של 5,000 ש״ח עבור תוצר מוגדר אינו הופך אוטומטית לחיוב נוסף אם העבודה התארכה. יש לבדוק את ההתקשרות ואת ההחלטה המקצועית."],
["היקף עבודה מוסכם","שיטת חישוב","מעקב זמן פנימי","בדיקת שינויים וגבייה"]
],[
"Fixed-fee versus hourly legal work: tracking the difference",
"Hourly work is tracked against time and agreed rates; fixed-fee work against scope, milestones and scope changes. In either model, distinguish revenue, charges and actual payments.",
["Hourly model","Keep rates and their history, time records and review before billing. Do not alter the rate for past work without an agreed basis."],
["Fixed-fee model","Define included scope, deliverables and the process for scope changes. Internal time records help understand costs even when billing is not hourly."],
["Example","A fixed ILS 5,000 agreement for a defined deliverable does not automatically create an additional charge when work takes longer. Review the agreement and professional decision."],
["Agreed scope","Calculation method","Internal time tracking","Scope and collection review"]
]],
["billing-review","time","product/finance",[
"בקרת חיובים וגבייה במשרד עורכי דין",
"בקרת חיובים מפרידה בין עבודה שבוצעה, סכום שאושר לחיוב, מסמך שהופק ותשלום שהתקבל. לכל שלב מצב משלו, ואסור להסיק תשלום רק מהפקת מסמך.",
["לפני הפקה","השוו בין הסכם, רישומי עבודה, הוצאות רלוונטיות ואישורים. סמנו פערים לטיפול במקום לתקן סכומים ללא עקבות."],
["לאחר הפקה","תעדו מסמך ומזהה אסמכתא, תאריך ותשלום כפי שהתקבל בפועל. מסמכים חשבונאיים תקפים מופקים באמצעות תהליך מתאים לפי החובות החלות."],
["דוגמה","חיוב בסך 2,000 ש״ח ותשלום של 1,200 ש״ח משאירים יתרה חשבונאית ראשונית של 800 ש״ח לפני התאמות אחרות. אין לסמן את החיוב כשולם במלואו."],
["התאמה להסכם","אישור לפני הפקה","תיעוד תשלום","מעקב יתרה וחריגים"]
],[
"Billing and collection review for a law firm",
"Billing review separates work performed, approved charges, issued documents and payments received. Each has its own state; issuing a document does not prove payment.",
["Before issuance","Compare the agreement, work records, relevant expenses and approvals. Flag discrepancies rather than silently editing amounts."],
["After issuance","Record document references, dates and actual payments. Valid accounting documents require an appropriate process under applicable obligations."],
["Example","A charge of ILS 2,000 with ILS 1,200 received leaves a preliminary balance of ILS 800 before other adjustments. Do not mark it fully paid."],
["Agreement reconciliation","Pre-issuance approval","Payment records","Balance and exception tracking"]
]],
["matter-access-control","trust","trust",[
"הרשאות גישה לתיקים במשרד עורכי דין: מה כדאי להפריד?",
"ניהול הרשאות נכון מפריד בין זהות המשתמש, חברות במשרד, גישה לתיק וגישה למסמך או פעולה. תפקיד ניהולי אינו חייב להקנות גישה לתוכן כל התיקים.",
["מיפוי גישה","קבעו מי רשאי לקרוא, לערוך, לשתף או לנהל הרשאות, ובאיזה היקף. התחילו מהגישה המינימלית הנחוצה ותעדו חריגים."],
["ביטול","בדקו מה קורה כשמשתמש עוזב תיק או משרד. ביטול חייב להשפיע גם על גישה דרך חיפוש, קישורים ישנים ושירותים מחוברים, ולא רק על התפריט."],
["תרגיל בדיקה","הקימו שני משתמשים סינתטיים ושני תיקים נפרדים. ודאו שמשתמש יכול לגשת לתיק שלו ואינו יכול לגשת לתיק האחר באמצעות כתובת ישירה."],
["זהות אישית","חברות ותפקיד","הרשאות תיק ומסמך","בדיקות שלילה וביטול"]
],[
"Law firm matter permissions: what to separate",
"Access management distinguishes user identity, office membership, matter access and document or action permission. An administrative role need not grant access to every matter's content.",
["Map access","Define who may read, edit, share or administer permissions and at what scope. Start with minimum necessary access and document exceptions."],
["Revocation","Check what happens when someone leaves a matter or office. Revocation must affect search, old links and connected services, not only navigation."],
["Test exercise","Create two synthetic users and two separate matters. Verify each can access their own matter and cannot reach the other through a direct URL."],
["Individual identity","Membership and role","Matter and document access","Denial and revocation tests"]
]],
["passkeys-for-law-firms","trust","trust",[
"Passkeys במשרד עורכי דין: מה כדאי להבין?",
"Passkey הוא אמצעי אימות המבוסס על מפתחות קריפטוגרפיים במקום סיסמה בלבד. הוא יכול להפחית תלות בסיסמאות, אך אינו מחליף הרשאות, מדיניות מכשירים ותהליך שחזור.",
["מכשירים וחשבונות","בדקו אילו מכשירים ואמצעי אימות זמינים, כיצד עובד חשבון אישי ומה קורה בעת החלפת טלפון או מחשב. אל תשתפו זהות בין עובדים."],
["פעולות רגישות","שקלו אימות נוסף לפעולות כגון שינוי הרשאות או שיתוף מידע, בהתאם למדיניות וסיכון. אימות זהות אינו כשלעצמו אישור לפעולה."],
["תרגיל שחזור","תרגלו אובדן מכשיר בסביבה סינתטית: איך מזהים את המשתמש, מבטלים גישה שאבדה ומאפשרים חזרה מבוקרת. פאלמה נמצאת בפיתוח; אין כאן הצהרת זמינות לייצור."],
["חשבון אישי","אמצעי אימות חלופי","ביטול מכשיר וסשן","שחזור מבוקר"]
],[
"Passkeys for law firms: what to understand",
"A passkey uses cryptographic keys rather than relying solely on a password. It can reduce password dependence but does not replace authorization, device policy or recovery procedures.",
["Devices and accounts","Check available devices and authentication methods, individual accounts and phone or computer replacement. Do not share identities between staff."],
["Sensitive actions","Consider additional verification for actions such as access changes or sharing according to policy and risk. Identity verification alone does not authorize an action."],
["Recovery exercise","Rehearse a lost device with synthetic data: identify the user, revoke lost access and restore it in a controlled manner. Palma is in development; this is not a production availability claim."],
["Individual accounts","Alternative authentication","Device and session revocation","Controlled recovery"]
]],
["law-firm-backups","trust","trust",[
"גיבוי ושחזור במשרד עורכי דין: מה לבדוק?",
"גיבוי מועיל רק אם ניתן לשחזר ממנו את המידע הדרוש באופן בטוח ובזמן שמתאים למשרד. קיום קובץ גיבוי או הודעת הצלחה אינו הוכחה לשחזור תקין.",
["הגדירו מטרות","קבעו אילו רשומות ומסמכים חייבים להיכלל, כמה עבודה ניתן לאבד ומהו זמן החזרה הרצוי. אלה החלטות עסקיות שיש להתאים לסיכון."],
["הפרדת הגיבוי","הגבילו גישה, הצפינו לפי הצורך ושמרו עותק שאינו תלוי באותו חשבון או מכשיר יחיד. בדקו גם מפתחות ותיעוד הנדרשים לשחזור."],
["תרגיל","שחזרו תיק סינתטי בסביבה מבודדת. השוו מזהים, קשרים, גרסאות וקבצים ובדקו הרשאות. תעדו זמן, פערים ופעולות תיקון."],
["היקף ומטרות שחזור","גישה והצפנה","עותק מבודד","תרגיל שחזור תקופתי"]
],[
"Law firm backup and recovery checklist",
"A backup is useful only if necessary information can be restored safely within a suitable time. A backup file or success message alone does not demonstrate recovery.",
["Define goals","Identify records and documents to include, acceptable work loss and desired recovery time. These are business decisions to match to risk."],
["Separate the backup","Restrict access, encrypt where appropriate and keep a copy independent of a single account or device. Check keys and documentation needed for recovery."],
["Exercise","Restore a synthetic matter in an isolated environment. Compare IDs, relationships, versions and files, then test permissions. Record duration and gaps."],
["Scope and recovery goals","Access and encryption","Independent copy","Periodic restore rehearsal"]
]],
["secure-document-sharing","trust","trust",[
"שיתוף מסמכים משפטיים: איך להגדיר גישה ממוקדת?",
"שיתוף ממוקד מעניק לנמען המזוהה גישה למידע הנחוץ בלבד, לפעולה הנדרשת ולמשך המתאים. שיתוף קישור אינו בהכרח הרשאה להעביר את הקובץ הלאה.",
["לפני השיתוף","בדקו גרסה, נמען, מטרת השיתוף, היקף המידע והאם נדרש אישור. שקלו הגבלת זמן וביטול, בהתאם לשירות ולמדיניות."],
["לאחר השיתוף","תעדו מי שיתף, מה שותף ולמי. בדקו שניתן לבטל גישה דרך הקישור ושאין גישה עקיפה למסמכים אחרים."],
["דוגמה","יועץ חיצוני מקבל מסמך מוגדר לצורך סקירה. אין צורך לתת לו חברות מלאה במשרד או הרשאה לכל מסמכי התיק. בדקו כיצד השירות אוכף מגבלה זו."],
["נמען וגרסה","מטרה והיקף","תוקף וביטול","בדיקת גישה לא מורשית"]
],[
"Controlled sharing of legal documents",
"Focused sharing gives an identified recipient only the necessary information, action and duration. A shared link does not necessarily authorize onward distribution.",
["Before sharing","Check version, recipient, purpose, scope and required approval. Consider expiration and revocation according to the service and policy."],
["After sharing","Record who shared what and with whom. Verify that access can be revoked and does not expose other documents indirectly."],
["Example","An external adviser receives a specific document for review. Full office membership or access to all matter documents is unnecessary. Test how the service enforces this."],
["Recipient and version","Purpose and scope","Expiry and revocation","Unauthorized-access test"]
]],
["legal-software-export","trust","guides/migration",[
"ייצוא נתונים מתוכנה משפטית: מה נחשב ייצוא שימושי?",
"ייצוא שימושי מאפשר להבין ולשחזר רשומות, קשרים וקבצים, ולא רק לפתוח גיליון עם שמות. יש לבדוק פורמט, שלמות, הרשאות ותיעוד לפני שמסתמכים על ייצוא.",
["בדיקת היקף","מפו לקוחות, תיקים, משימות, מועדים, מסמכים וגרסאות. בררו אילו מזהים וקשרים נשמרים ואילו נתונים אינם כלולים."],
["בדיקת פורמט","גיליון מתאים לרשומות טבלאיות; קבצים מקוריים וגרסאות עשויים לדרוש מבנה נוסף. בדקו קידוד עברית, תאריכים, מטבעות ומזהים שאינם משתנים."],
["תרגיל","ייצאו תיק סינתטי ובנו ממנו רשימת מסמכים ומשימות במערכת בדיקה. השוו כמות וקשרים, וודאו שאין מידע של תיק שלא הורשיתם לייצא."],
["מפת ישויות וקשרים","פורמטים וקידוד","בדיקת שלמות והרשאות","שחזור לדוגמה"]
],[
"What makes a legal software data export useful?",
"A useful export preserves interpretable records, relationships and files, rather than only a spreadsheet of names. Check format, completeness, authorization and documentation.",
["Scope","Map clients, matters, tasks, dates, documents and versions. Ask which IDs and relationships are preserved and what is omitted."],
["Format","A spreadsheet suits tabular records; original files and versions may need additional structure. Check Hebrew encoding, dates, currencies and stable IDs."],
["Exercise","Export a synthetic matter and reconstruct its document and task list in a test environment. Compare counts and links and ensure unauthorized matters are absent."],
["Entity and relationship map","Formats and encoding","Completeness and access checks","Sample reconstruction"]
]],
["legal-software-evaluation","trust","product",[
"איך לבחור תוכנה לניהול משרד עורכי דין?",
"בחרו לפי תרחישי עבודה אמיתיים, איכות הרשאות, אפשרות ייצוא ושחזור, התאמה לנייד, עלויות כוללות ותמיכה. רשימת תכונות לבדה אינה מוכיחה התאמה למשרד.",
["הכינו תרחישים","בדקו פתיחת תיק, איתור גרסה, רישום זמן, הקצאת משימה ובדיקת מועד. השתמשו באותה דוגמה סינתטית בכל כלי כדי להשוות באופן הוגן."],
["בדקו את הקצוות","נסו הרשאה מוגבלת, אובדן חיבור, תיקון טעות וייצוא. שאלו מה פעיל כיום ומה רק מתוכנן, ומה תלוי בשירות נוסף."],
["השוו עלויות","כללו רישיונות, הטמעה, מעבר נתונים, הדרכה, שירות ויציאה. תעדו אילו הבטחות מגובות בבדיקה. פאלמה כרגע מציעה דמו ולא סביבת ייצור."],
["תרחיש אחיד","בדיקות הרשאה וייצוא","עלות כוללת","הבחנה בין זמין למתוכנן"]
],[
"How to choose law firm management software",
"Choose using real workflows, access controls, export and recovery, mobile fit, total cost and support. A feature checklist alone does not prove fit.",
["Prepare scenarios","Test matter opening, version retrieval, time recording, task assignment and deadline review. Use the same synthetic example across tools for a fair comparison."],
["Test the edges","Try restricted access, lost connectivity, mistake correction and export. Ask what works today, what is planned and what depends on another service."],
["Compare costs","Include licensing, onboarding, migration, training, support and exit. Record which promises were verified. Palma currently offers a demo rather than production use."],
["Common test scenario","Access and export checks","Total cost","Available versus planned"]
]],
["legal-ai-verification","digital","product/sheilta",[
"שימוש בבינה מלאכותית בעבודה משפטית: איך בודקים תשובה?",
"תשובת AI היא הצעה לבדיקה, לא אסמכתא משפטית בפני עצמה. יש לאמת מקורות, ציטוטים, עובדות והתאמה להקשר לפני הסתמכות מקצועית.",
["מגדירים שאלה","הגדירו מה מבקשים למצוא, תחום שיפוט, סוג מקור וטווח זמן. אל תשלחו מידע מוגן לכלי שאינו מורשה לכך."],
["בודקים מקורות","פתחו את המקור המקורי, השוו ציטוטים ובדקו שהמסקנה אינה מוצגת מחוץ להקשר. אם המקור חסר או אינו נגיש, סמנו אי-ודאות."],
["דוגמה","מודל מציע פסק דין בתשובה לשאלה. יש לבדוק שקיים פסק הדין, שהוא רלוונטי ושנוסח הציטוט מדויק. שאילתא בדמו אינה מנוע מחקר משפטי חיצוני."],
["שאלה והקשר","בדיקת הרשאה לפני העלאה","מקורות מקוריים","אישור מקצועי"]
],[
"How to verify AI answers in legal work",
"An AI answer is a suggestion to check, not a legal authority by itself. Verify sources, quotations, facts and contextual relevance before professional reliance.",
["Frame the question","Define the information sought, jurisdiction, source type and time range. Do not send protected information to an unauthorized tool."],
["Check sources","Open the original source, compare quotations and check context. Mark uncertainty when a source is missing or inaccessible."],
["Example","A model suggests a judgment. Verify it exists, is relevant and is quoted accurately. Sheilta in the demo is not an external legal research engine."],
["Question and context","Authorization before upload","Original sources","Professional approval"]
]],
["legal-research-workflow","digital","product/sheilta",[
"ניהול מחקר משפטי: איך לתעד מקורות ומסקנות?",
"מחקר משפטי מסודר שומר את שאלת המחקר, מקורות שנבדקו, תאריך הבדיקה ומסקנות עם מגבלות. כך אפשר לשחזר את ההנמקה ולא רק לקרוא סיכום.",
["שאלת המחקר","פרקו שאלה מורכבת לתת-שאלות והגדירו אילו עובדות ידועות ואילו עדיין דורשות בירור. תעדו מונחי חיפוש ומקורות מורשים."],
["רשומת מקור","שמרו מזהה מקור, קישור או הפניה, קטע רלוונטי והסבר מדוע הוא קשור לשאלה. בדקו עדכניות ומעמד לפי ההקשר."],
["מסירה","הפרידו בין תוצאה ראשונית, מסקנה שאושרה ושאלות פתוחות. אל תסמנו תוצר AI כמחקר מאומת רק משום שהוא נראה מקצועי."],
["שאלות ותתי-שאלות","מקורות והפניות","מגבלות ועדכניות","בדיקה ואישור"]
],[
"Documenting legal research sources and conclusions",
"A structured research workflow preserves the question, sources checked, review date and conclusions with limitations. It makes reasoning retrievable, not just its summary.",
["Research question","Break a complex question into subquestions and identify known versus unresolved facts. Record search terms and authorized sources."],
["Source record","Keep a source identifier, citation or link, relevant passage and why it matters. Review currency and authority in context."],
["Handoff","Separate preliminary findings, approved conclusions and open questions. Do not label AI output verified merely because it looks professional."],
["Questions and subquestions","Sources and citations","Limitations and currency","Review and approval"]
]],
["mobile-legal-work","digital","product",[
"עבודה משפטית מהנייד: איך לשמור על רציפות ואבטחה?",
"הנייד מתאים לפעולות קצרות כמו איתור מידע, סקירת משימות ורישום הערה. פעולות מורכבות או רגישות דורשות מסך, הקשר ותהליך אישור שמתאימים לסיכון.",
["חלוקת עבודה","זהו פעולות שמתבצעות מחוץ למשרד ומה דורש סקירה ארוכה במחשב. בדקו שהמשימה נשארת באותו הקשר במעבר בין מכשירים."],
["סביבה פיזית","שקלו חשיפת מסך, התראות עם מידע רגיש ומכשיר שאבד. הגדירו מדיניות נעילה ושיתוף, ולא רק נוחות כניסה."],
["תרגיל","פתחו משימה סינתטית בנייד, המשיכו אותה במחשב ובדקו שהמצב לא הוכפל. בדקו גם התנהגות בהיעדר רשת לפני הסתמכות על יכולת לא מקוונת."],
["פעולות שמתאימות לנייד","הגנת מסך והתראות","רציפות בין מכשירים","בדיקת רשת ואובדן מכשיר"]
],[
"Mobile legal work: continuity and security",
"Mobile devices suit short actions such as finding records, reviewing tasks and recording a note. Complex or sensitive work requires a screen, context and approval process suited to risk.",
["Divide the work","Identify what happens away from the office and what requires extended desktop review. Check that a task retains its context across devices."],
["Physical environment","Consider shoulder surfing, sensitive notifications and lost devices. Define locking and sharing policy rather than focusing only on sign-in convenience."],
["Exercise","Open a synthetic task on mobile, continue on desktop and check it has not duplicated. Test network loss before relying on any offline capability."],
["Mobile-suitable actions","Screen and notification protection","Cross-device continuity","Network and lost-device checks"]
]],
["legal-workflow-automation","digital","product/sheilta",[
"אוטומציה במשרד עורכי דין: מאילו תהליכים להתחיל?",
"התחילו באוטומציה של פעולות חוזרות, הפיכות ובעלות סיכון נמוך, כגון יצירת תבנית משימה. השאירו החלטות מקצועיות, הרשאות ופעולות מחייבות תחת בקרה מפורשת.",
["בחירת מועמד","מפו תדירות, זמן ידני, שיעור טעויות והשלכות כשל. תהליך שאינו מוגדר היטב ידנית אינו בהכרח מתאים לאוטומציה."],
["בקרת ביצוע","הגדירו טריגר, תנאים, פעולה, תיעוד, דרך ביטול והתנהגות במקרה של ניסיון חוזר. אל תפעילו פעולות חיצוניות ללא הרשאה מתאימה."],
["דוגמה","פתיחת תיק סינתטי יכולה להציע רשימת משימות לפי סוג תיק. אין לסמן בדיקת ניגוד עניינים או מועד משפטי כמאושרים רק משום שנוצרה משימה."],
["תהליך וטריגר","אישור לפעולות רגישות","טיפול בכשל ובכפילות","מדידה לפני ואחרי"]
],[
"Where to start with law firm workflow automation",
"Begin with repeated, reversible, low-risk actions such as creating a task template. Keep professional decisions, permissions and consequential actions under explicit review.",
["Choose a candidate","Map frequency, manual time, error rates and failure consequences. A poorly defined manual process is not necessarily ready to automate."],
["Execution controls","Define trigger, conditions, action, records, reversal and retry behavior. Do not trigger external actions without appropriate authorization."],
["Example","Opening a synthetic matter can suggest a task list by type. It must not mark a conflict check or legal deadline approved merely because a task was created."],
["Process and trigger","Approval for sensitive actions","Failure and duplicate handling","Before-and-after measurement"]
]],
["law-firm-kpis","digital","product/finance",[
"מדדים לניהול משרד עורכי דין: אילו נתונים כדאי למדוד?",
"מדדים שימושיים מחברים החלטה עסקית לנתון מוגדר: עומס תיקים, משימות חסומות, זמן לחיוב, גבייה ואיכות שירות. מדד ללא הגדרה עקבית עלול להטעות.",
["הגדירו מכנה","קבעו מהו תיק פעיל, איזו שעה נחשבת לחיוב ואילו תשלומים נכללים. ציינו טווח זמן ושינויים בשיטת המדידה כדי להשוות תקופות."],
["מדדי איזון","לצד כמות משימות או הכנסות, עקבו אחר חריגים, תיקונים, פערי גבייה ואיכות. אין להסיק ביצועי עובד רק מזמן מסך או מכמות לחיצות."],
["דוגמה","יחס שעות לחיוב לשעות עבודה של 24 מתוך 40 הוא 60%. לפני הסקת מסקנות, בדקו חופשות, עבודה פנימית, הסכמים ורישומים חסרים."],
["הגדרה ומקור","תקופה ומכנה","איכות וחריגים","סקירה ללא מידע עודף"]
],[
"Law firm KPIs: which metrics are worth tracking?",
"Useful metrics connect a business decision to a defined measure: matter workload, blocked tasks, billable time, collections and service quality. Inconsistent definitions can mislead.",
["Define denominators","Decide what counts as an active matter, billable hour or included payment. Record period and methodology changes before comparing."],
["Balance the measures","Alongside tasks or revenue, review exceptions, corrections, collection gaps and quality. Do not infer employee performance solely from screen time or clicks."],
["Example","Twenty-four billable hours out of forty working hours is 60%. Before interpreting, consider leave, internal work, agreements and missing records."],
["Definition and source","Period and denominator","Quality and exceptions","Proportionate reporting"]
]],
["client-service-workflow","digital","product/matters",[
"שיפור שירות לקוחות במשרד עורכי דין: איך בונים שגרה?",
"שירות עקבי נשען על ציפיות ברורות, תיעוד פניות, אחראי לתשובה ועדכון כשיש שינוי. אוטומציה יכולה לסייע בתיאום, אך אינה צריכה להבטיח תוצאות משפטיות.",
["תיאום ציפיות","הגדירו ערוץ תקשורת, אופן עדכון, מה נדרש מהלקוח ומי מטפל בפנייה. הפרידו בין יעד פנימי לתגובה לבין התחייבות חוזית."],
["ניהול פניות","תעדו בקשה ומצב, והעבירו אותה לאדם המתאים. הימנעו מכפילות כאשר לקוח פונה בכמה ערוצים; קשרו רשומות באופן מורשה."],
["סקירת איכות","בדקו פניות פתוחות, תשובות שלא נמסרו וחריגים חוזרים. בקשו משוב באופן מידתי, בלי להשתמש בפרטי תיקים למטרות שיווקיות לא מורשות."],
["ערוץ וציפיות","פנייה ואחראי","עדכון על שינויים","סקירה ומשוב"]
],[
"Building a consistent law firm client service routine",
"Consistent service rests on clear expectations, recorded enquiries, a responsible responder and updates when circumstances change. Automation may coordinate work but should not promise legal outcomes.",
["Set expectations","Define communication channels, update routines, information needed from the client and responsibility. Separate internal response targets from contractual commitments."],
["Manage enquiries","Record request and status, then route to the right person. Avoid duplication when a client contacts multiple channels; link records only when authorized."],
["Review quality","Check open enquiries, unanswered commitments and recurring exceptions. Seek proportionate feedback without using matter details for unauthorized marketing."],
["Channels and expectations","Request and owner","Change updates","Review and feedback"]
]]
];
export function knowledgePages(lang){
 const i=lang==="he"?3:4;
 return records.map(r=>{
  const [title,answer,...rest]=r[i];
  const checklist=rest.pop();
  return {slug:"guides/"+r[0],title,description:answer,sections:rest,checklist,cluster:r[1],product:r[2],kind:"guide",editorialStatus:"draft"};
 });
}
