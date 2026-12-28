import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch();
try{
 const p=await browser.newPage({viewport:{width:320,height:740},reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/sign-draft-fixture",r=>r.fulfill({contentType:"text/html",body:'<!doctype html><html lang="he" dir="rtl"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/sign-drafts.css"><div id="host"></div></html>'}));
 for(const f of ["sign-drafts.mjs","sign-draft-session.mjs","sign-drafts.css"])await p.route("**/"+f,async r=>r.fulfill({contentType:f.endsWith(".css")?"text/css":"text/javascript",body:await readFile("apps/connected/"+f,"utf8")}));
 await p.goto("http://127.0.0.1:4173/sign-draft-fixture");
 await p.evaluate(async()=>{const {mountSignDrafts}=await import("/sign-drafts.mjs");const u=n=>"d1000000-0000-0000-0000-"+String(n).padStart(12,"0"),scope={workspace:u(1),matter:u(2),version:u(3)};window.requests=[];let saved=null,lose=true;
 window.dispose=mountSignDrafts(document.querySelector("#host"),{...scope,actor:u(4),current:()=>true,api:async(path,d)=>{
 if(d.workspace!==scope.workspace||d.matter!==scope.matter)throw Error("scope");
 if(path==="/api/matter-people-page")return {workspace:scope.workspace,matter:scope.matter,items:[{user_id:u(4),email:"owner@example.invalid"}],next:null};
 if(path==="/api/sign-draft-list")return {items:saved?[{id:u(5),source_version_id:scope.version,revision:1,signable:false}]:[],next:null};
 if(path==="/api/sign-preview-read"){
  if(d.page!==1)return {...scope,page:d.page,status:"unavailable",signable:false};
  const png="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2UAAAAASUVORK5CYII=";
  const bytes=Uint8Array.from(atob(png),c=>c.charCodeAt(0)),sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  return {...scope,page:1,status:"ready",signable:false,png,metadata:{schema:"palma.pdf.preview.v1",signable:false,renderedPage:1,pageCount:2,pages:[{},{}],coordinateSpace:"display-crop-top-left-normalized",raster:{mime:"image/png",width:1,height:1,bytes:bytes.length,sha256}}};
 }
 if(path==="/api/sign-draft-save"){window.requests.push(structuredClone(d));const r={status:"saved",draft:u(5),revision:1,draftDigest:"a".repeat(64),signable:false,replayed:!lose};saved=r;if(lose){lose=false;throw Error("lost");}return r;}
 throw Error(path);
 }});});
 await p.getByRole("button",{name:"טיוטות חתימה",exact:true}).click();await p.getByRole("button",{name:"טיוטה חדשה",exact:true}).click();
 assert.equal(await p.getByText(/PDF בלבד\. תצוגה מאומתת אם זמינה\. אין חתימה או שליחה\./).count(),1);
 assert.equal(await p.getByText("אין שינויים שלא נשמרו",{exact:true}).count(),0);
 await p.getByRole("button",{name:"טעינת תמונת העמוד",exact:true}).click();
 await p.getByText("תמונת העמוד אומתה. המיקום עדיין אינו מאושר להטבעת חתימה.",{exact:true}).waitFor();
 const image=p.locator(".sign-connected-paper image");assert.equal(await image.count(),1);assert.match(await image.getAttribute("href"),/^blob:/);
 await p.getByRole("button",{name:"הגדלה",exact:true}).click();assert.equal(await p.locator(".sign-connected-viewport").getAttribute("data-zoom"),"150");
 await p.getByRole("button",{name:"עמוד הבא",exact:true}).click();assert.equal(await image.count(),0);
 await p.getByRole("button",{name:"טעינת תמונת העמוד",exact:true}).click();await p.getByText("תמונת העמוד עדיין לא זמינה. אפשר להמשיך בעריכה משוערת.",{exact:true}).waitFor();assert.equal(await image.count(),0);
 await p.getByRole("button",{name:"עמוד קודם",exact:true}).click();
 await p.getByRole("button",{name:"הוספת שדה",exact:true}).click();await p.getByRole("button",{name:"ימינה",exact:true}).click();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.getByRole("button",{name:"שמירת טיוטה",exact:true}).click();
 await p.getByRole("button",{name:"נסה שוב את אותה שמירה",exact:true}).click();
 await p.getByText("טיוטה נשמרה בשרת המקומי. אין חתימה.",{exact:true}).waitFor();
 const req=await p.evaluate(()=>window.requests);assert.equal(req.length,2);assert.deepEqual(req[0],req[1]);assert.equal(req[0].layout.fields[0].x,110000);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 await p.evaluate(()=>window.dispose());assert.equal(await p.locator("#host").textContent(),"");assert.deepEqual(errors,[]);
}finally{await browser.close();}
