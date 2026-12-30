// Before/after screenshots of the synthetic demo for pull request review.
// Usage: node scripts/visual-review.mjs <base-dist> <head-dist> <output-dir>
// Reads static files only. No backend, account or real data.
import http from "node:http";
import {readFile,writeFile,mkdir,rm} from "node:fs/promises";
import {resolve,join,extname,sep} from "node:path";
import {pathToFileURL} from "node:url";
import {ROUTE_COVERAGE} from "../packages/design-system/coverage.mjs";
const [baseDir,headDir,outDir]=process.argv.slice(2,5).map(p=>resolve(p));
const acceptance=process.argv[5]==="--acceptance";
if(!outDir)throw Error("Usage: visual-review.mjs <base-dist> <head-dist> <output-dir>");
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);

const SCREENS=[["today","היום"],["inbox","תיבת קליטה"],["matters","תיקים"],["matter","תיק"],["docs","מסמכים"],["comparison","השוואת מסמכים"],["tasks","משימות"],["people","אנשים"],["time","זמן ומועדים"],["worktime","שעות עבודה"],["finance","כספים"],["tools","כלים"],["sheilta","שאילתא"],["history","היסטוריה"],["help","עזרה"],["create","יצירה"],["settings","הגדרות"]];
if(JSON.stringify(SCREENS.map(([id])=>id).sort())!==JSON.stringify(Object.keys(ROUTE_COVERAGE).sort()))throw Error("Visual review must cover every work route");
const VIEWS=acceptance?[390,768,1024,1280,1440].flatMap(width=>["light","dark"].map(theme=>["w"+width+"-"+theme,width+"px "+theme,width,width===390?844:900,theme])):[["mobile","נייד",390,844,"light"],["mobile-dark","נייד כהה",390,844,"dark"],["desktop","מחשב",1440,900,"light"]];
const PAGES=[["welcome.html","welcome","כניסה"],["marketing/","marketing","אתר שיווקי"],["marketing/en/","marketing-en","English website"],["sign-lab.html","sign-lab","עורך שדות חתימה"],
 // Newer than the fixed acceptance baseline, so only the pull request comparison can show them.
 ...(acceptance?[]:[["interest-lab.html","interest-lab","מחשבון ריבית"],["interest-lab.html?example=payment","interest-lab-payment","מחשבון ריבית, תשלום חלקי"]])];
// First synthetic personal matter in apps/demo/model.mjs.
const MATTER="21000000-0000-0000-0000-000000000001";
// Text antialiasing can differ by a few pixels between two runs of the same build.
const NOISE_PIXELS=24;
const NOW=new Date("2026-01-14T10:00:00+02:00");
const TYPES={".html":"text/html; charset=utf-8",".mjs":"text/javascript",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".txt":"text/plain",".png":"image/png"};

function serve(dir){
 const server=http.createServer(async(req,res)=>{
  try{
   let path=decodeURIComponent(new URL(req.url,"http://x").pathname);if(path.endsWith("/"))path+="index.html";
   const file=resolve(join(dir,path));if(!file.startsWith(dir+sep))throw Error("outside");
   const body=await readFile(file);res.writeHead(200,{"Content-Type":TYPES[extname(file)]??"application/octet-stream","Cache-Control":"no-store"});res.end(body);
  }catch{res.writeHead(404);res.end();}
 });
 return new Promise(done=>server.listen(0,"127.0.0.1",()=>done({url:"http://127.0.0.1:"+server.address().port+"/",close:()=>server.close()})));
}

async function capture(browser,origin,target,[,,width,height,colorScheme]){
 const context=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion:"reduce",locale:"he-IL",timezoneId:"Asia/Jerusalem"});
 const errors=[];
 try{
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  if(target.file){
   const response=await page.goto(origin+target.file);if(!response.ok())return {missing:true,errors};
  }else{
   await page.addInitScript(({id,matter})=>{sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:id==="comparison"?"docs":id,matter:id==="matter"?matter:null}));},{id:target.id,matter:MATTER});
   await page.goto(origin);await page.locator('html[data-boot="ready"]').waitFor({timeout:10000});
   if(target.id==="comparison"){
    await page.locator(".palma-document-list input").nth(0).check();
    await page.locator(".palma-document-list input").nth(1).check();
    await page.locator("#compare-selected").click();
    await page.getByRole("button",{name:"אישור וביצוע"}).click();
   }
   await page.locator('#main[data-page="'+target.id+'"]').waitFor({timeout:10000});
  }
  await page.evaluate(()=>document.fonts.ready);
  // Grow the viewport to the page height, so that the fixed dock does not cover content.
  const full=await page.evaluate(()=>document.documentElement.scrollHeight);
  if(!acceptance&&full>height)await page.setViewportSize({width,height:Math.min(full,6000)});
  await page.waitForTimeout(400);
  if(acceptance&&await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))errors.push("Horizontal document overflow");
  return {png:await page.screenshot({animations:"disabled",caret:"hide"}),errors};
 }catch(e){return {failed:e.message.split("\n")[0],errors};}
 finally{await context.close();}
}

// Compared in the browser so that no image dependency is needed.
async function changedPixels(page,a,b){
 if(a.equals(b))return 0;
 return page.evaluate(async([x,y,noise])=>{
  const load=async s=>createImageBitmap(await(await fetch("data:image/png;base64,"+s)).blob());
  const [p,q]=await Promise.all([load(x),load(y)]),w=Math.max(p.width,q.width),h=Math.max(p.height,q.height);
  const data=i=>{const c=new OffscreenCanvas(w,h).getContext("2d",{willReadFrequently:true});c.drawImage(i,0,0);return c.getImageData(0,0,w,h).data;};
  const m=data(p),n=data(q);let count=0;
  for(let i=0;i<m.length;i+=4)if(Math.abs(m[i]-n[i])+Math.abs(m[i+1]-n[i+1])+Math.abs(m[i+2]-n[i+2])+Math.abs(m[i+3]-n[i+3])>24)count++;
  return count>noise?count/(w*h):0;
 },[a.toString("base64"),b.toString("base64"),NOISE_PIXELS]);
}

await rm(outDir,{recursive:true,force:true});await mkdir(outDir,{recursive:true});
const browser=await chromium.launch(),before=await serve(baseDir),after=await serve(headDir),results=[];
try{
 const compare=await(await browser.newContext()).newPage();
 const targets=[...SCREENS.map(([id,label])=>({id,label})),...PAGES.map(([file,id,label])=>({file,id,label}))];
 for(const view of VIEWS)for(const target of targets){
  if(acceptance&&target.file&&![390,1440].includes(view[2]))continue;
  const [a,b]=await Promise.all([capture(browser,before.url,target,view),capture(browser,after.url,target,view)]);
  const name=target.id+"-"+view[0],row={name,screen:target.label,view:view[1],errors:b.errors};
  if(b.failed||b.missing)row.status=a.png?"broken":"unavailable";
  else if(!a.png)row.status="new";
  else{row.ratio=await changedPixels(compare,a.png,b.png);row.status=row.ratio>0?"changed":"same";}
  if(b.failed)row.detail=b.failed;
  if(acceptance&&(a.failed||a.missing||a.errors.length))row.baselineIssue=a.failed??(a.missing?"Baseline page unavailable":a.errors.join("; "));
  if(acceptance||row.status!=="same"){
   if(a.png)await writeFile(join(outDir,name+"-before.png"),a.png);
   if(b.png)await writeFile(join(outDir,name+"-after.png"),b.png);
  }
  results.push(row);console.log(row.status.padEnd(12),name,row.ratio?(row.ratio*100).toFixed(2)+"%":"",row.errors.join("; "));
 }
}finally{await browser.close();before.close();after.close();}
await writeFile(join(outDir,"results.json"),JSON.stringify(results,null,1)+"\n");

// report.md is posted on the pull request. %IMAGES% becomes the published image location.
const clean=t=>String(t).replace(/[<>|`@\r\n]/g," ").slice(0,160);
const visible=results.filter(r=>!["same","unavailable"].includes(r.status)),same=results.filter(r=>r.status==="same").length;
const broken=results.filter(r=>r.status==="broken"||r.status==="unavailable"||r.errors.length);
const NOTE={changed:r=>r.ratio<.0001?"שינוי קטן מאוד":(r.ratio*100).toFixed(r.ratio<.01?2:0)+"% מהפיקסלים השתנו",new:()=>"מסך חדש",broken:()=>"לא נטען אחרי השינוי"};
const report=["<!-- palma-visual-review -->",'<div dir="rtl">',"","## לפני ואחרי",""];
report.push(visible.length?visible.length+" תצוגות השתנו, "+same+" נשארו זהות.":"אין שינוי נראה לעין ב-"+same+" התצוגות שנבדקו.","");
if(broken.length)report.push("**דורש בדיקה:**",...broken.map(r=>"- "+r.screen+" ("+r.view+"): "+clean(r.detail??r.errors[0]??"המסך לא נטען")),"");
for(const [index,[id,label,width]] of VIEWS.entries()){
 const rows=visible.filter(r=>r.name.endsWith("-"+id)&&SCREENS.concat(PAGES.map(p=>[p[1]])).some(([s])=>r.name===s+"-"+id));if(!rows.length)continue;
 const size=width<700?260:440,image=(r,side)=>{const has=side==="before"?r.status!=="new":r.status!=="broken",url="%IMAGES%/"+r.name+"-"+side+".png";return has?'<a href="'+url+'"><img src="'+url+'" width="'+size+'" alt="'+r.screen+", "+r.view+", "+(side==="before"?"לפני":"אחרי")+'"></a>':"—";};
 report.push("<details"+(index===0?" open":"")+"><summary><b>"+label+"</b> ("+rows.length+")</summary>","","| מסך | לפני | אחרי |","| --- | --- | --- |",...rows.map(r=>"| **"+r.screen+"**<br>"+NOTE[r.status](r)+" | "+image(r,"before")+" | "+image(r,"after")+" |"),"","</details>","");
}
report.push("<details><summary><b>איך מגיבים</b></summary>","","מעתיקים, ממלאים ושולחים כתגובה. שורה לכל ממצא.","","```text","החלטה: מאשר / צריך תיקון / נדחה","","מסך | מה ראיתי | מה ציפיתי | חוסם או לא","```","","</details>","","הצילומים מציגים מצב פתיחה של כל מסך, עם נתוני דמה וללא תנועה. הם לא בודקים אנימציות, חלונות נפתחים או את הגרסה המחוברת.","","</div>");
await writeFile(join(outDir,"report.md"),report.join("\n")+"\n");
if(acceptance){
 const expected=SCREENS.length*VIEWS.length+PAGES.length*4;
 if(results.length!==expected||broken.length||results.some(r=>r.baselineIssue))process.exitCode=1;
 console.log("Acceptance capture",JSON.stringify({expected,captured:results.length,same,changed:results.filter(r=>r.status==="changed").length,broken:broken.length,baselineIssues:results.filter(r=>r.baselineIssue).length}));
}
