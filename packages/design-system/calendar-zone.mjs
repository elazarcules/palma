// A calendar date is not an elapsed 24-hour duration. Use runtime IANA zone data.
const zone="Asia/Jerusalem",minute=60000,dayMs=86400000;
const fmt=new Intl.DateTimeFormat("en-GB",{timeZone:zone,calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"longOffset"});
function parts(instant){
 const d=new Date(instant);if(!Number.isFinite(+d))throw new RangeError("Invalid instant");
 return Object.fromEntries(fmt.formatToParts(d).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
}
export function jerusalemDay(instant){const p=parts(instant);return p.year.padStart(4,"0")+"-"+p.month+"-"+p.day;}
export function jerusalemClock(instant,{offset=false}={}){
 const p=parts(instant);return p.hour+":"+p.minute+(offset?" "+p.timeZoneName.replace(/^GMT/,"UTC"):"");
}
export function jerusalemDayRange(day){
 if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
 const center=Date.parse(day+"T00:00:00.000Z");
 if(!Number.isFinite(center)||new Date(center).toISOString().slice(0,10)!==day||day<"1900-01-02"||day>"2099-12-30")return null;
 const next=new Date(center+dayMs).toISOString().slice(0,10);
 // Find the first real instant of each civil date, including DST transitions.
 function firstDate(target,guess){
  let lo=guess-2*dayMs,hi=guess+2*dayMs;
  while(hi-lo>1){const mid=Math.floor((hi+lo)/2);if(jerusalemDay(mid)<target)lo=mid;else hi=mid;}
  if(jerusalemDay(hi)!==target||hi%minute!==0)return null;
  return hi;
 }
 const from=firstDate(day,center),to=firstDate(next,center+dayMs);
 if(from===null||to===null||to<=from||to-from<23*3600000||to-from>25*3600000)return null;
 return Object.freeze({start:new Date(from).toISOString(),end:new Date(to).toISOString(),minutes:(to-from)/minute});
}

// Return every minute-aligned instant that round-trips to this civil minute.
// The supported civil-day range bounds the search to at most 1500 minutes.
// Never silently normalize a gap or choose an occurrence of a repeated hour.
export function jerusalemWallCandidates(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))return [];
 const day=value.slice(0,10),clock=value.slice(11),range=jerusalemDayRange(day);
 if(!range)return [];
 const out=[];
 for(let t=Date.parse(range.start),end=Date.parse(range.end);t<end;t+=minute){
  const p=parts(t);
  if(p.year.padStart(4,"0")+"-"+p.month+"-"+p.day===day&&p.hour+":"+p.minute===clock)
   out.push(Object.freeze({instant:new Date(t).toISOString(),offset:p.timeZoneName.replace(/^GMT/,"UTC")}));
 }
 return Object.freeze(out);
}
