// Private review artifact: offline HTML, no external resources or unescaped HTML.
import {readFile, readdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
const esc = v => String(v ?? "").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusLabels={same:"ללא שינוי",changed:"השתנה",new:"חדש",broken:"נכשל",unavailable:"לא זמין"};
const allowedName=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function renderReview(rows, filenames) {
  if(!Array.isArray(rows)||rows.length>200)throw Error("Invalid review rows");
  const files=new Set(filenames), seen=new Set();
  const counts={same:0,changed:0,new:0,broken:0,unavailable:0};
  for(const r of rows){
    if(!r||typeof r.name!=="string"||!allowedName.test(r.name)||r.name.length>100||seen.has(r.name)||!Object.hasOwn(counts,r.status))throw Error("Invalid review row");
    seen.add(r.name);counts[r.status]++;
  }
  const img=(r,side)=>{
    const name=r.name+"-"+side+".png";
    return files.has(name)?'<a href="'+esc(name)+'"><img loading="lazy" src="'+esc(name)+'" alt="'+esc(r.screen)+" "+(side==="before"?"לפני":"אחרי")+'"></a>':"<p>אין צילום</p>";
  };
  const details=rows.filter(r=>r.status!=="same"||(Array.isArray(r.errors)&&r.errors.length)||r.baselineIssue||files.has(r.name+"-before.png")||files.has(r.name+"-after.png")).map(r=>{
    const errors=Array.isArray(r.errors)?r.errors.slice(0,10).map(x=>esc(String(x).slice(0,500))).join("<br>"):"";
    const ratio=typeof r.ratio==="number"&&Number.isFinite(r.ratio)&&r.ratio>=0&&r.ratio<=1?" ("+(r.ratio*100).toFixed(2)+"%)":"";
    return '<section><h2>'+esc(r.screen)+' | '+esc(r.view)+'</h2><p>'+statusLabels[r.status]+ratio+'</p>'+(errors||r.detail||r.baselineIssue?'<p role="note">'+esc(String(r.detail??"").slice(0,500))+'<br>'+errors+(r.baselineIssue?'<br>Baseline: '+esc(String(r.baselineIssue).slice(0,500)):'')+'</p>':"")+'<div class="pair"><figure><figcaption>לפני</figcaption>'+img(r,"before")+'</figure><figure><figcaption>אחרי</figcaption>'+img(r,"after")+'</figure></div></section>';
  }).join("");
  return '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Palma | סקירה ויזואלית</title><style>html{color-scheme:light dark}body{font:16px/1.6 system-ui,sans-serif;margin:24px auto;padding:0 16px;max-width:1100px}section{border-top:1px solid GrayText;padding-block:16px}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0;min-width:0}img{width:100%;height:auto;display:block}figcaption{font-weight:650;margin-bottom:8px}a:focus-visible{outline:2px solid currentColor}@media(max-width:600px){.pair{grid-template-columns:minmax(0,1fr)}} </style></head><body><h1>סקירה ויזואלית של פאלמה</h1><p>נתוני דמה בלבד. סקירה מקומית, לא אישור פריסה או בדיקה במכשיר פיזי.</p><p>'+Object.keys(counts).map(k=>statusLabels[k]+": "+counts[k]).join(" | ")+'</p>'+(details||"<p>לא נמצאו שינויים חזותיים.</p>")+'</body></html>';
}
export async function writeReview(dir){
  const rows=JSON.parse(await readFile(join(dir,"results.json"),"utf8"));
  const files=(await readdir(dir,{withFileTypes:true})).filter(f=>f.isFile()).map(f=>f.name);
  await writeFile(join(dir,"report.html"),renderReview(rows,files));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv.length!==3)throw Error("Usage: visual-review-report.mjs <artifact-dir>");
  await writeReview(process.argv[2]);
}
