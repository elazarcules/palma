// Required design consumers, not a declaration of visual acceptance.
const entry=(kind,family,journeys,width="standard",attention="browse")=>Object.freeze({kind,family,width,attention,journeys:Object.freeze(journeys)});
export const ROUTE_COVERAGE=Object.freeze({
 today:entry("dashboard","card",["agenda","task-review","time-dial"]),
 inbox:entry("list","intake",["filter","review","assign"]),
 matters:entry("list","card",["expand","open","return"]),
 matter:entry("workspace","card",["inspector","documents","sheilta","worktime"],"work","inspect"),
 docs:entry("list","reading",["select","compare","return"]),
 comparison:entry("review","reading",["before-after","return"],"review","inspect"),
 tasks:entry("list","card",["expand","complete","undo"]),
 people:entry("list","card",["expand","conversation"]),
 time:entry("workspace","calendar",["month","date","worktime"],"work","inspect"),
 finance:entry("workspace","finance",["tabs","composer","review"]),
 tools:entry("directory","navigation",["open","return"]),
 worktime:entry("workspace","control",["start","pause","finish","return"],"work","inspect"),
 sheilta:entry("workspace","sheilta",["draft","conversation","history","artifact"],"work","inspect"),
 history:entry("list","reading",["review","undo"]),
 help:entry("reading","reading",["help","return"]),
 create:entry("form","creation",["review","confirm","cancel"]),
 settings:entry("form","control",["preferences","protection","focus"])
});
export function routeContract(route){return ROUTE_COVERAGE[route]??null;}
export const SURFACE_ROUTES=Object.freeze(Object.fromEntries(Object.entries(ROUTE_COVERAGE).map(([route,profile])=>[route,profile.width])));
export function validateCoverage(){return Object.keys(ROUTE_COVERAGE).length===17&&Object.values(ROUTE_COVERAGE).every(p=>["standard","work","review"].includes(p.width)&&["browse","inspect"].includes(p.attention)&&p.journeys.length>0);}

