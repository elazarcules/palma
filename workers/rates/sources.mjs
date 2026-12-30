// Official sources and strict parsers. A parser accepts only the exact shape it knows.
// Anything else throws a code, so a changed source stops the feed instead of storing a guess.
const boi="https://edge.boi.gov.il/FusionEdgeServer/sdmx/v2/data/dataflow/BOI.STATISTICS";
export class SourceError extends Error{constructor(code){super(code);this.code=code;}}
const stop=code=>{throw new SourceError(code);};
const VALUE=/^\d{1,5}(\.\d{1,6})?$/;
const realDate=v=>{const t=Date.parse(`${v}T00:00:00Z`);return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;};
const daysAgo=(now,n)=>new Date(now.getTime()-n*86400000).toISOString().slice(0,10);
const json=text=>{try{return JSON.parse(text);}catch{return stop("invalid-json");}};
const number=v=>{const s=typeof v==="number"&&Number.isFinite(v)?String(v):"";return VALUE.test(s)?s:stop("invalid-value");};
const unique=items=>new Set(items.map(i=>i.series+i.date)).size===items.length?items:stop("duplicate-period");

export function parseCsv(text){
 const rows=[];let row=[],cell="",quoted=false;
 const src=text.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
 for(let i=0;i<src.length;i++){
  const c=src[i];
  if(quoted){if(c==='"'&&src[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
  else if(c==='"')quoted=true;
  else if(c===","){row.push(cell);cell="";}
  else if(c==="\n"){row.push(cell);rows.push(row);row=[];cell="";}
  else cell+=c;
 }
 if(quoted)stop("invalid-csv");
 if(cell||row.length){row.push(cell);rows.push(row);}
 return rows;
}
export function parseBoi(text,{code,series,expect}){
 const [head,...rows]=parseCsv(text);
 const need=["SERIES_CODE","UNIT_MULT","TIME_PERIOD","OBS_VALUE",...Object.keys(expect)];
 if(!head||need.some(n=>!head.includes(n)))stop("unexpected-columns");
 if(!rows.length)stop("no-observations");
 return unique(rows.map(r=>{
  if(r.length!==head.length)stop("invalid-csv");
  const o=Object.fromEntries(head.map((h,i)=>[h,r[i]]));
  if(o.SERIES_CODE!==code||o.UNIT_MULT!=="0"||Object.entries(expect).some(([k,v])=>o[k]!==v))stop("unexpected-series");
  if(!realDate(o.TIME_PERIOD))stop("invalid-date");
  if(!VALUE.test(o.OBS_VALUE))stop("invalid-value");
  return{series,date:o.TIME_PERIOD,value:o.OBS_VALUE};
 }));
}
export function parseCbs(text){
 const d=json(text);
 if(!Array.isArray(d?.month)||d.month.length!==1||d.month[0].code!==120010||!Array.isArray(d.month[0].date)||!d.month[0].date.length||d.paging?.last_page!==1)stop("unexpected-shape");
 return unique(d.month[0].date.map(o=>{
  const base=/^Average (\d{4})$/.exec(o?.currBase?.baseDesc??"");
  if(!base)stop("unknown-base");
  if(!Number.isInteger(o.year)||!Number.isInteger(o.month))stop("invalid-date");
  const date=`${o.year}-${String(o.month).padStart(2,"0")}-01`;if(!realDate(date))stop("invalid-date");
  // The base year stays in the series name. A new base is a new, unregistered series.
  return{series:`cbs.cpi.base-${base[1]}`,date,value:number(o.currBase.value)};
 }));
}
const accountant={"ריבית שקלית":"ag.shekel-interest","ריבית צמודה":"ag.linked-interest","דמי פיגורים":"ag.late-fee"};
export function parseAccountant(text){
 const d=json(text);
 if(d?.success!==true||!Array.isArray(d.result?.records)||d.result.records.length!==d.result.total)stop("unexpected-shape");
 return Object.entries(accountant).map(([name,series])=>{
  const found=d.result.records.filter(r=>r?.interestname?.trim()===name);
  if(found.length!==1)stop("missing-or-repeated-rate");
  // Month first: "10/1/2026" is 1 October. The source has also shown the day before a quarter.
  const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4}) 12:00:00 AM$/.exec(found[0].ineffecfrom??"");if(!m)stop("invalid-date");
  const raw=`${m[3]}-${m[1].padStart(2,"0")}-${m[2].padStart(2,"0")}`;if(!realDate(raw))stop("invalid-date");
  const quarter=[raw,daysAgo(new Date(`${raw}T00:00:00Z`),-1)].find(v=>/-(01|04|07|10)-01$/.test(v));
  if(!quarter)stop("not-a-quarter");
  return{series,date:quarter,value:number(found[0].annual)};
 });
}
const fx=(id,code,currency)=>({id,type:"text/csv",
 url:now=>`${boi}/EXR/1.0/${code}?startPeriod=${daysAgo(now,21)}&format=csv`,
 parse:t=>parseBoi(t,{code,series:`boi.${currency.toLowerCase()}-ils`,expect:{BASE_CURRENCY:currency,COUNTER_CURRENCY:"ILS",UNIT_MEASURE:"ILS",DATA_TYPE:"OF00"}})});
export const FEEDS=Object.freeze([
 fx("boi-usd","RER_USD_ILS","USD"),fx("boi-eur","RER_EUR_ILS","EUR"),
 {id:"boi-interest",type:"text/csv",url:now=>`${boi}/BR/1.0/MNT_RIB_BOI_D?startPeriod=${daysAgo(now,21)}&format=csv`,
  parse:t=>parseBoi(t,{code:"MNT_RIB_BOI_D",series:"boi.interest",expect:{IR_FV_TYPE:"RIB_BOI",UNIT_MEASURE:"PT"}})},
 {id:"cbs-cpi",type:"application/json",url:()=>"https://api.cbs.gov.il/index/data/price?id=120010&format=json&download=false&last=6&lang=en",parse:parseCbs},
 {id:"accountant-general",type:"application/json",url:()=>"https://data.gov.il/api/3/action/datastore_search?resource_id=d1cdadd7-f6b6-40a2-aab9-73230d5fe294&limit=100",parse:parseAccountant}
]);
