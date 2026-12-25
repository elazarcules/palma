import {SURFACE_ROUTES} from "./surface-system.mjs";
// Required design consumers, not a declaration of visual acceptance.
const entry=(kind,family,journeys)=>Object.freeze({kind,family,journeys:Object.freeze(journeys)});
export const ROUTE_COVERAGE=Object.freeze({
 today:entry("dashboard","card",["agenda","task-review","time-dial"]),
 inbox:entry("list","intake",["filter","review","assign"]),
 matters:entry("list","card",["expand","open","return"]),
 matter:entry("workspace","card",["inspector","documents","sheilta","worktime"]),
 docs:entry("list","reading",["select","compare","return"]),
 comparison:entry("review","reading",["before-after","return"]),
 tasks:entry("list","card",["expand","complete","undo"]),
 people:entry("list","card",["expand","conversation"]),
 time:entry("workspace","calendar",["month","date","worktime"]),
 finance:entry("workspace","finance",["tabs","composer","review"]),
 tools:entry("directory","navigation",["open","return"]),
 worktime:entry("workspace","control",["start","pause","finish","return"]),
 sheilta:entry("workspace","sheilta",["draft","conversation","history","artifact"]),
 history:entry("list","reading",["review","undo"]),
 help:entry("reading","reading",["help","return"]),
 create:entry("form","creation",["review","confirm","cancel"]),
 settings:entry("form","control",["preferences","protection","focus"])
});
export function routeContract(route){return ROUTE_COVERAGE[route]??null;}
export function validateCoverage(){return Object.keys(SURFACE_ROUTES).length===Object.keys(ROUTE_COVERAGE).length&&Object.keys(SURFACE_ROUTES).every(r=>Object.hasOwn(ROUTE_COVERAGE,r));}
