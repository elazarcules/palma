import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
const w="10000000-0000-0000-0000-000000000001",other="10000000-0000-0000-0000-000000000002",actor="10000000-0000-0000-0000-000000000003",session="10000000-0000-4000-8000-000000000004";
const files={"/connected-time-fixture":"apps/connected/index.html","/app.mjs":"apps/connected/app.mjs","/sign-drafts.mjs":"apps/connected/sign-drafts.mjs","/sign-draft-session.mjs":"apps/connected/sign-draft-session.mjs","/sign-drafts.css":"apps/connected/sign-drafts.css","/letterheads.mjs":"apps/connected/letterheads.mjs","/party-directory.mjs":"apps/connected/party-directory.mjs","/matter-commercial.mjs":"apps/connected/matter-commercial.mjs","/finance-terms.mjs":"apps/connected/finance-terms.mjs","/time-live-view.mjs":"apps/connected/time-live-view.mjs","/capture.mjs":"apps/connected/capture.mjs","/calendar.mjs":"apps/connected/calendar.mjs","/calendar-split.mjs":"apps/connected/calendar-split.mjs","/calendar-adjustment.mjs":"apps/connected/calendar-adjustment.mjs","/calendar-adjustment-review.mjs":"apps/connected/calendar-adjustment-review.mjs","/capture.css":"apps/connected/capture.css","/evidence-reader.mjs":"apps/connected/evidence-reader.mjs","/evidence-reader.css":"apps/connected/evidence-reader.css","/packages/design-system/attention-policy.mjs":"packages/design-system/attention-policy.mjs","/packages/design-system/cascade.mjs":"packages/design-system/cascade.mjs","/packages/design-system/time-live.mjs":"packages/design-system/time-live.mjs","/packages/design-system/worktime.mjs":"packages/design-system/worktime.mjs"};
let state="idle",rev=0,anchor=null,acc=0,commands=[],receipt=null;
try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/*",async route=>{
  const path=new URL(route.request().url()).pathname;
  if(files[path])return route.fulfill({contentType:path.endsWith(".mjs")?"text/javascript":path.endsWith(".css")?"text/css":"text/html",body:await readFile(files[path],"utf8")});
  if(!path.startsWith("/api/"))return route.continue();
  const p=route.request().postDataJSON(),reply=(v,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(v)});
  if(path==="/api/login")return reply({actor});
  if(path==="/api/workspaces")return reply([{id:w,name:"ראשי"},{id:other,name:"נוסף"}]);
  if(path==="/api/workspace-core")return reply({workspace:{id:p.workspace},matters:[],resources:[]});
  if(path==="/api/workspace-versions")return reply({workspace:p.workspace,versions:[]});
  if(path==="/api/time-snapshot"){const r={state:state!=="idle"&&p.workspace!==w?"blocked":state,revision:rev,server_now:new Date().toISOString()};if(["running","paused"].includes(r.state))Object.assign(r,{session,anchor,accumulated_ms:acc});return reply(r);}
  if(path==="/api/time-command"){
   commands.push(p);
   if(receipt&&receipt.operation===p.operation)return reply({...receipt,replayed:true});
   assert.equal(p.workspace,w);assert.equal(p.revision,rev);if(p.command==="start"){state="running";anchor=new Date().toISOString();}else if(p.command==="pause"){state="paused";acc=1000;anchor=null;}else if(p.command==="resume"){state="running";anchor=new Date().toISOString();}else if(p.command==="finish"){state="idle";acc=2000;anchor=null;}
   receipt={status:"committed",operation:p.operation,revision:++rev,session,state:p.command==="finish"?"stopped":state,accumulated_ms:acc,draft:p.command==="finish"?session:null,replayed:false};
   if(p.command==="start")return reply({},502);return reply(receipt);
  }
  if(path==="/api/time-drafts")return reply([{id:session,state:"draft",raw_ms:2000}]);
  if(path==="/api/logout")return reply({local:true,upstream:true});
  return reply({},404);
 });
 await page.goto("http://127.0.0.1:4173/connected-time-fixture");
 await page.locator("#email").fill("time@example.invalid");await page.locator("#password").fill("synthetic");await page.getByRole("button",{name:"התחברות",exact:true}).click();
 const root=page.locator("#time-live");await root.getByRole("button",{name:"התחל מדידה"}).click();
 await root.getByText("אישור הפעולה לא התקבל.",{exact:false}).waitFor();assert.ok(await root.getByRole("button",{name:"התחל מדידה"}).isDisabled());
 await root.getByRole("button",{name:"בדוק אישור פעולה"}).click();await root.getByText("מדידה פעילה",{exact:true}).waitFor();assert.equal(commands[0].operation,commands[1].operation);
 await root.getByRole("button",{name:"השהה פעילות"}).click();await root.getByText("בהשהיה",{exact:true}).waitFor();
 assert.equal(await root.locator(".palma-time-dial-clock").innerText(),"00:00:01");
 await page.locator("#workspace").selectOption(other);await root.getByText("פעילות פתוחה במרחב אחר").waitFor();assert.equal(await root.locator(".palma-time-dial-clock").innerText(),"—");
 await page.locator("#workspace").selectOption(w);await root.getByRole("button",{name:"המשך פעילות"}).click();
 await root.getByRole("button",{name:"סיים מדידה"}).click();await root.getByText("מוכן למדידה",{exact:true}).waitFor();
 await root.getByRole("button",{name:"הצג טיוטות מדידה"}).click();await root.getByText("00:00:02",{exact:true}).waitFor();
 await page.getByRole("button",{name:"התנתקות"}).click();assert.equal(await root.locator(".palma-time-dial").count(),0);
 assert.deepEqual(errors,[]);console.log("Connected Time browser: replay, scoped projection, actions and draft");
}finally{await browser.close();}
