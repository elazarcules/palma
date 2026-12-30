import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch(process.env.PALMA_CHROMIUM?{executablePath:process.env.PALMA_CHROMIUM}:{});
const url="http://127.0.0.1:4173/interest-lab.html",evidence=process.env.PALMA_FLUID_EVIDENCE;
const agorot=async l=>Number((await l.textContent()).replace(/[^\d.]/g,""));
try{
 for(const [width,height,theme] of [[390,844,"light"],[320,720,"dark"],[768,1024,"light"],[1440,900,"light"]]){
  const p=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  const shot=async name=>{if(evidence){await mkdir(evidence,{recursive:true});await p.screenshot({path:evidence+"/interest-"+name+"-"+width+"-"+theme+".png",fullPage:true,animations:"disabled"});}};
  const fits=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"overflow at "+width);
  await p.goto(url);assert.equal(await p.locator("html").getAttribute("data-theme"),theme);await fits();await shot("empty");
  // CALC-38: nothing is chosen for the user and no total is shown.
  assert.equal(await p.locator("input[type=radio]:checked").count(),0);assert.ok(await p.locator("#answer").isHidden());
  await p.locator("#missing button").first().click();assert.equal(await p.evaluate(()=>document.activeElement.id),"principal");
  await p.keyboard.type("100000");await p.locator("#interestFrom").fill("2025-06-01");await p.locator("#dueDate").fill("2025-07-01");await p.locator("#until").fill("2026-12-30");
  assert.equal(await p.locator("#principal").inputValue(),"100,000");
  await p.locator('input[name=lateFees][value=yes]').focus();await p.keyboard.press("Space");
  assert.ok(await p.locator("#answer").isVisible());const before=await agorot(p.locator("#total"));assert.ok(before>100000);
  // A partial payment asks for its choices and removes the old total.
  await p.locator("#add").click();assert.equal(await p.evaluate(()=>document.activeElement.id),"date-p1");
  await p.locator("#date-p1").fill("2026-03-15");await p.locator("#amount-p1").fill("30,000");
  assert.ok(await p.locator("#answer").isHidden());assert.match(await p.locator("#waiting-text").textContent(),/2 פרטים/);
  await p.locator("#allocation-options input").first().check();await p.locator("#base-options input").first().check();
  const after=await agorot(p.locator("#total"));assert.ok(after<before-30000);
  assert.equal(await p.locator('#choice-list .interest-option[data-on=true]').count(),2);
  for(const t of await p.locator('#choice-list .interest-option[data-on=true] bdi').all())assert.equal(await agorot(t),after);
  await p.locator("#detail summary").click();assert.ok(await p.locator('#steps li[data-kind=payment]').isVisible());await fits();await shot("payment");
  // Errors sit next to the field and clear the total.
  await p.locator("#amount-p1").fill("1,5");await p.locator("#amount-p1").blur();
  assert.equal(await p.locator("#amount-p1").getAttribute("aria-invalid"),"true");assert.ok(await p.locator("#amount-p1-error").isVisible());assert.ok(await p.locator("#answer").isHidden());
  await p.locator("#payments button").click();assert.ok(await p.locator("#allocation").isHidden());assert.equal(await agorot(p.locator("#total")),before);
  // CALC-17: a quarter without a published rate.
  await p.locator("#until").fill("2027-01-20");assert.ok(await p.locator("#provisional").isVisible());await p.locator("#until").fill("2028-01-01");assert.ok(await p.locator("#answer").isHidden());
  // CALC-33: an old debt that was already late.
  await p.locator('[data-example=old]').click();assert.ok(await p.locator("#joins").isVisible());await fits();await shot("old");
  await p.locator("#dueDate").fill("2025-03-01");assert.ok(await p.locator("#joins").isHidden());assert.ok(await p.locator("#joins-law").isVisible());
  // Touch targets and names.
  const small=await p.locator(".interest-lab button:visible,.interest-lab input:not([type=radio]):visible,.interest-lab select:visible,.interest-choice:visible,summary:visible").evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().height<47.5).map(e=>e.outerHTML.slice(0,80)));assert.deepEqual(small,[]);
  assert.equal(await p.locator("#bar").isVisible(),width<=860);
  await p.locator("#clear").click();assert.equal(await p.locator("input[type=radio]:checked").count(),0);assert.ok(await p.locator("#answer").isHidden());
  assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
