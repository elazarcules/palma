import test from "node:test";
import assert from "node:assert/strict";
import {createCommunication} from "./communication-model.mjs";
import {createModel} from "./model.mjs";
test("DM local messages are scoped, references validated and reset",()=>{const c=createCommunication(),data=createModel().read("personal"),seed={id:"p-m1",detail:"דמה"};assert.equal(c.messages("personal",seed).length,1);assert.equal(c.send("personal",seed,"תגובה","bad",null,data),null);assert.equal(c.send("personal",seed,"","initial","not-found",data),null);assert.ok(c.send("personal",seed,"בדיקה","initial",data.documents[0].id,data));assert.equal(c.messages("personal",seed).length,2);assert.equal(c.messages("firm",seed).length,1);c.reset("personal");assert.equal(c.messages("personal",seed).length,1);});
test("deterministic queries preserve matter boundaries and unsupported requests stay explicit",()=>{const c=createCommunication(),data=createModel().read("personal"),m=data.matters[0].id;assert.ok(c.ask("personal",m,"משימות פתוחות",data));assert.deepEqual(c.chat("personal",m)[0].items,[data.tasks[0].title]);assert.ok(c.ask("personal",m,"שאלה חופשית",data));assert.equal(c.chat("personal",m)[1].matched,false);assert.deepEqual(c.chat("personal",null),[]);assert.deepEqual(c.chat("firm",m),[]);assert.equal(c.ask("personal","unknown","משימות פתוחות",data),false);c.reset("personal");assert.deepEqual(c.chat("personal",m),[]);});
test("tool entrance is one shot per scope",()=>{const c=createCommunication();assert.equal(c.firstTools("personal"),true);assert.equal(c.firstTools("personal"),false);assert.equal(c.firstTools("firm"),true);});

test("Sheilta history lists only threads in current workspace and visible matters",()=>{
 const c=createCommunication(),model=createModel(),data=model.read("personal"),firm=model.read("firm"),m=data.matters[0].id;
 c.ask("personal",m,"משימות פתוחות",data);c.ask("personal",null,"תיקים פעילים",data);c.ask("firm",null,"הצג מסמכים",firm);
 const history=c.chatHistory("personal",data);assert.equal(history.length,2);assert.equal(history[0].matter,null);assert.equal(history[1].matter,m);assert.equal(history[1].count,1);
 assert.equal(c.chatHistory("firm",firm).length,1);assert.equal(c.chatHistory("personal",{...data,matters:[]}).length,1);
 c.reset("personal");assert.deepEqual(c.chatHistory("personal",data),[]);assert.equal(c.chatHistory("firm",firm).length,1);
});

test("finance proposal is deterministic, explicit and scoped; no draft or mutation on ask",()=>{
 const c=createCommunication(),model=createModel(),data=model.read("personal"),matter=data.matters[0].id;
 assert.ok(c.ask("personal",matter,"הכן טיוטת חשבונית",data));assert.deepEqual(c.chat("personal",matter)[0].proposal,{kind:"finance-draft",intent:"הכנת חשבונית"});
 assert.ok(c.ask("personal",matter,"הכן בקשת תשלום",data));assert.equal(c.chat("personal",matter)[1].proposal.intent,"בקשת תשלום");
 assert.ok(c.ask("personal",matter,"הפק חשבונית ושלח ללקוח",data));assert.equal(c.chat("personal",matter)[2].proposal,null);assert.equal(c.chat("personal",matter)[2].matched,false);
 assert.deepEqual(c.chat("firm",matter),[]);assert.deepEqual(c.chat("personal",null),[]);assert.deepEqual(model.read("personal"),data);
});
