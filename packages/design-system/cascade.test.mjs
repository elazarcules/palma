import test from "node:test";
import assert from "node:assert/strict";
import {createReadScope,startCascade} from "./cascade.mjs";
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
test("core and secondary begin concurrently; primary is available first",async()=>{
 const scope=createReadScope(),a=deferred(),b=deferred(),calls=[];
 const c=startCascade(scope,()=>{calls.push("core");return a.promise},()=>{calls.push("versions");return b.promise});
 await Promise.resolve();assert.deepEqual(calls,["core","versions"]);
 a.resolve("primary");assert.deepEqual(await c.primary,{ok:true,value:"primary"});
 b.resolve("secondary");assert.deepEqual(await c.secondary,{ok:true,value:"secondary"});
});
test("secondary failure is independent and retryable, including early rejection",async()=>{
 const scope=createReadScope(),a=deferred();
 const c=startCascade(scope,()=>a.promise,()=>Promise.reject(Error("secondary")));
 assert.equal((await c.secondary).ok,false);a.resolve(1);assert.equal((await c.primary).value,1);
 assert.equal(await scope.read("secondary",()=>2),2);
});
test("inflight deduplication, no retained payload, isolation by scope",async()=>{
 const a=createReadScope(),b=createReadScope(),d=deferred();let calls=0;
 const p=a.read("read",()=>{calls++;return d.promise});const q=a.read("read",()=>{calls++;return 99});
 assert.equal(p,q);assert.equal(await b.read("read",()=>3),3);d.resolve(1);assert.equal(await p,1);assert.equal(calls,1);
 assert.equal(await a.read("read",()=>{calls++;return 2}),2);assert.equal(calls,2);
});
test("closing a scope rejects late results even if transport ignores abort",async()=>{
 const a=createReadScope(),d=deferred();let observed;
 const p=a.read("read",signal=>{observed=signal;return d.promise});
 await Promise.resolve();a.close();assert.equal(observed.aborted,true);d.resolve("old tenant");
 await assert.rejects(p,{name:"AbortError"});await assert.rejects(a.read("new",()=>1),{name:"AbortError"});
});
test("closed scope never invokes deferred fetcher",async()=>{
 const scope=createReadScope();let invoked=false;const p=scope.read("read",()=>{invoked=true});scope.close();
 await assert.rejects(p,{name:"AbortError"});assert.equal(invoked,false);
});
