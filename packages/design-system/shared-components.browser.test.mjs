import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const {chromium}=await import(pathToFileURL(process.env.PALMA_PLAYWRIGHT_MODULE).href);
const browser=await chromium.launch({headless:true});
try{
 for(const [width,theme,dir] of [[390,"dark","rtl"],[1440,"light","ltr"]]){
  const p=await browser.newPage({viewport:{width,height:900},colorScheme:theme,reducedMotion:"reduce"}),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/shared-component-fixture",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><html dir="'+dir+'" data-theme="'+theme+'"><head><meta charset="utf-8"><link rel="stylesheet" href="/packages/design-system/tokens.css"><link rel="stylesheet" href="/packages/design-system/components.css"></head><body><main id="fixture"></main></body></html>'}));
  await p.goto("http://127.0.0.1:4173/shared-component-fixture");
  await p.evaluate(async()=>{
   const {decorateAction}=await import("/packages/design-system/symbols.mjs");
   const {conversationInput}=await import("/packages/design-system/conversation.mjs");
   const {pageHeading,pageSection}=await import("/packages/design-system/surface-system.mjs");
   const root=document.querySelector("#fixture");pageHeading(root,"Sample",null,{route:"sheilta"});
   const panel=pageSection(root,"Actions",{kind:"list"});
   for(const kind of ["secondary","tertiary"]){const button=document.createElement("button");button.id=kind;button.type="button";button.className="quiet";button.textContent=kind;decorateAction(button,{kind,symbol:"check"});panel.append(button);}
   const form=document.createElement("form"),input=document.createElement("textarea");input.setAttribute("aria-label","Message");
   const {row,send}=conversationInput(document,input,{sendLabel:"Send"});send.id="send";form.append(row);panel.append(form);
   form.addEventListener("submit",e=>{e.preventDefault();form.dataset.submitted=input.value;});
  });
  for(const id of ["secondary","tertiary"]){
   const control=p.locator("#"+id);
   const info=await control.evaluate(n=>{const s=getComputedStyle(n),icon=getComputedStyle(n.querySelector("svg"));return {border:s.borderTopWidth,style:s.borderTopStyle,display:s.display,icon:icon.width,height:n.getBoundingClientRect().height};});
   assert.equal(info.border,"1px");assert.equal(info.style,"solid");assert.equal(info.display,"inline-flex");assert.equal(info.icon,"20px");assert.ok(info.height>=48);
   await control.focus();assert.equal(await control.evaluate(n=>getComputedStyle(n).outlineStyle),"solid");
  }
  assert.equal(await p.locator(".palma-heading-symbol").evaluate(n=>getComputedStyle(n).width),"24px");
  assert.equal(await p.locator(".palma-conversation-input").evaluate(n=>getComputedStyle(n).display),"flex");
  const send=p.getByRole("button",{name:"Send",exact:true});assert.equal(await send.evaluate(n=>n.getBoundingClientRect().width),48);
  await p.getByRole("textbox",{name:"Message"}).fill("Synthetic");await send.focus();await send.press("Enter");
  assert.equal(await p.locator("form").getAttribute("data-submitted"),"Synthetic");
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Shared work components render and operate without demo CSS.");
}finally{await browser.close();}
