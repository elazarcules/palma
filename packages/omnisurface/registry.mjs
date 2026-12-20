// Public capability descriptions only. Never put user or matter data here.
const entry=(id,label,aliases,route,renderer,selection=[],mode="navigate")=>Object.freeze({
 id,label,aliases:Object.freeze(aliases),route,renderer,selection:Object.freeze(selection),mode
});
export const registry=Object.freeze([
 entry("office.today","היום",["היום","מה עליי לעשות","today","my day"],"/today","Today"),
 entry("workspace.switch","החלפת מרחב עבודה",["החלפת משרד","מרחב עבודה","switch workspace"],"/workspaces","WorkspacePicker"),
 entry("matter.list","תיקים",["תיקים","תיק משפטי","matters","cases"],"/matters","MatterList"),
 entry("matter.create","פתיחת תיק",["פתח תיק","תיק חדש","יצירת תיק","new matter"],"/matters/new","MatterForm"),
 entry("matter.open","פתיחת תיק קיים",["פתח את התיק","open matter"],"/matters","MatterDetail",["matter"]),
 entry("document.list","מסמכים",["מסמכים","חוזים","documents"],"/docs","DocumentList"),
 entry("document.capture","קליטת מסמך",["סרוק","סריקה","העלאת מסמך","צילום מסמך","scan","upload document"],"/capture","CaptureForm"),
 entry("document.compare","השוואת מסמכים",["השווה","השוה","השוואה","השוואת חוזים","השווה גרסאות","compare","diff"],"/docs/compare","ComparisonForm",["version","version"],"review"),
 entry("document.extraction","חילוץ טקסט",["חילוץ טקסט","ocr","טקסט מהמסמך","extract text"],"/docs","ExtractionReview",["version"]),
 entry("share.review","שיתוף מבוקר",["שתף","שיתוף","שלח לקולגה","share","invite"],"/connect/share","ShareReview",["resource"],"step-up-route"),
 entry("task.list","משימות",["משימות","מה המשימות שלי","tasks"],"/tasks","TaskList"),
 entry("task.complete","השלמת משימה",["סמן כהושלם","סיים משימה","השלם משימה","complete task"],"/tasks","TaskReview",["task"],"review"),
 entry("time.open","זמן ומועדים",["יומן","מועד","דיווח שעות","calendar","time"],"/time","TimeWorkspace"),
 entry("tools.open","כלים",["כלים","pdf","tools"],"/tools","ToolCatalog"),
 entry("help.open","עזרה",["עזרה","איך משתמשים","help"],"/help","Help")
]);
const byId=new Map(registry.map(c=>[c.id,c]));
export function capability(id){return byId.get(id)??null;}
