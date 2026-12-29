import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 for(const width of [390,1440])for(const reducedMotion of ["no-preference","reduce"]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion,colorScheme:"dark"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:4173/");await p.locator('html[data-boot="ready"]').waitFor();
  const inspect=async(trigger,selector,ms)=>{
   await trigger.scrollIntoViewIfNeeded();
   const state=await trigger.evaluate((button,selector)=>{
    button.click();const n=document.querySelector(selector);
    return {visible:!!n?.getClientRects().length,durations:n?.getAnimations().filter(a=>a.effect?.target===n).map(a=>a.effect.getTiming().duration)??[]};
   },selector);
   assert.equal(state.visible,true,selector);
   if(reducedMotion==="reduce")assert.deepEqual(state.durations,[],selector);
   else assert.ok(state.durations.includes(ms),selector+" "+JSON.stringify(state));
  };
  await p.locator("#attention-messages").click();
  await inspect(p.getByRole("button",{name:"פתיחת שיחה",exact:true}).first(),"#attention-content",240);
  const attach=p.getByRole("button",{name:"צירוף מסמך דמה",exact:true});
  await inspect(attach,".palma-attachment-panel",180);
  await attach.click();assert.equal(await p.locator(".palma-attachment-panel").isVisible(),false);
  assert.equal(await attach.getAttribute("aria-expanded"),"false");
  assert.equal(await p.locator(".palma-attachment-panel").evaluate(n=>n.getAnimations().length),0);
  await inspect(p.getByRole("button",{name:"חזרה לשיחות",exact:true}),"#attention-content",240);
  await p.keyboard.press("Escape");assert.equal(await p.locator("#attention-content").textContent(),"");
  await p.evaluate(()=>sessionStorage.setItem("palma-preview-route-v1",JSON.stringify({key:"personal",page:"sheilta",matter:null})));
  await p.reload();await p.locator('html[data-boot="ready"]').waitFor();
  const field=p.getByRole("textbox",{name:"שאלה לשאילתא"});
  await field.fill("הכן טיוטת חשבונית");await p.getByRole("button",{name:"שליחה לשאילתא",exact:true}).click();
  await p.getByRole("button",{name:"פתיחת טופס דמה",exact:true}).click();
  const dialog=p.locator(".palma-action-dialog[open]");await dialog.waitFor();
  await dialog.getByLabel("סכום דוגמה (₪)").fill("125");
  await inspect(dialog.getByRole("button",{name:"סקירת טיוטה",exact:true}),".palma-action-dialog[open] .palma-action-content",240);
  assert.equal(await dialog.locator(".palma-action-content").getAttribute("data-stage"),"review");
  await inspect(dialog.getByRole("button",{name:"חזרה לעריכה",exact:true}),".palma-action-dialog[open] .palma-action-content",240);
  assert.equal(await dialog.getByLabel("סכום דוגמה (₪)").inputValue(),"125");
  await p.keyboard.press("Escape");assert.equal(await dialog.count(),0);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Context motion: thread navigation, attachment menu, finance review/back and retained draft at both widths and motion preferences.");
}finally{await browser.close();}
