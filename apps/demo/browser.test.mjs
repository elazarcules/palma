// Test-only browser runner. Runtime demo has no external dependencies.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
let errors=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4173/");
 await page.getByRole("heading",{name:"היום שלך",exact:true}).waitFor();
 const desktop=page.locator("#desktop-nav");
 await desktop.getByRole("button",{name:"מסמכים",exact:true}).click();
 await page.getByRole("checkbox",{name:"הסכם — גרסה 3"}).check();
 await page.getByRole("checkbox",{name:"הסכם — גרסה 4"}).check();
 await page.getByRole("button",{name:"השווה את הנבחרים"}).click();
 await page.getByRole("button",{name:"אישור וביצוע בדמו"}).click();
 await page.getByRole("heading",{name:"3 שינויים",exact:true}).waitFor();
 assert.ok((await page.locator("#content").innerText()).includes("1,950,000"));
 await desktop.getByRole("button",{name:"משימות",exact:true}).click();
 await page.getByRole("button",{name:"סקירה והשלמה"}).first().click();
 await page.getByRole("button",{name:"אישור וביצוע בדמו"}).click();
 await page.getByText("הושלמה",{exact:true}).waitFor();
 await page.locator("#workspace").selectOption("firm");
 await desktop.getByRole("button",{name:"משימות",exact:true}).click();
 assert.equal(await page.getByText("הושלמה",{exact:true}).count(),0);
 await page.locator("#workspace").selectOption("personal");
 await desktop.getByRole("button",{name:"נכנס",exact:true}).click();
 await page.getByRole("button",{name:"קליטה ושיוך",exact:true}).click();
 await page.getByText("טיוטה שנקלטה מהתיבה (דמה)",{exact:true}).waitFor();
 await desktop.getByRole("button",{name:"תיקים",exact:true}).click();
 await page.getByRole("button",{name:"תיק חדש",exact:true}).click();
 await page.getByRole("button",{name:"צור תיק דמה",exact:true}).click();
 await page.getByRole("heading",{name:/תיק חדש להדגמה/}).waitFor();
 await page.locator("#lock").click();
 await page.getByRole("heading",{name:"סביבת העבודה נעולה"}).waitFor();
 assert.equal(await page.locator("#omni").isVisible(),false);
 assert.ok(!(await page.locator("#content").innerText()).includes("תיק חדש להדגמה"));
 await page.locator("#lock").click();
 await page.locator("#privacy").click();
 assert.equal(await page.locator("#omni").isVisible(),false);
 await page.locator("#privacy").click();
 await page.locator("#theme").click();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),"rgb(0, 0, 0)");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:800});
  const nav=page.locator(width<=700?"#mobile-nav":"#desktop-nav");
  await nav.getByRole("button",{name:"כלים",exact:true}).click();
  await page.getByRole("heading",{name:"כלים",exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"horizontal overflow at "+width);
  await nav.getByRole("button",{name:"תיקים",exact:true}).click();
  await page.getByRole("heading",{name:"תיקים",exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"matter overflow at "+width);
 }
 assert.deepEqual(errors,[]);
 console.log("Browser smoke tests passed: comparison, tasks, inbox, matter creation, workspace isolation, privacy, dark and responsive widths");
}finally{await browser.close();}
