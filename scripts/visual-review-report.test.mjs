import test from "node:test";
import assert from "node:assert/strict";
import {renderReview,writeReview} from "./visual-review-report.mjs";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const row={name:"today-mobile",screen:"היום",view:"נייד",status:"changed",ratio:0.1,errors:[]};
test("private offline review references only local existing images",()=>{
 const html=renderReview([row],["today-mobile-before.png","today-mobile-after.png"]);
 assert.match(html,/src="today-mobile-before.png"/);
 assert.match(html,/src="today-mobile-after.png"/);
 assert.doesNotMatch(html,/https?:\/\//);
 assert.match(html,/10\.00%/);
});
test("untrusted labels and errors are escaped, invalid image paths rejected",()=>{
 const html=renderReview([{...row,screen:'<script>alert(1)</script>',detail:'"><img src=x>',errors:["<iframe>"]}],["today-mobile-after.png"]);
 assert.doesNotMatch(html,/<script|<iframe|<img src=x/);
 assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(html,/src="today-mobile-before.png"/);
 for(const bad of [{...row,name:"../x"},{...row,status:"__proto__"}])assert.throws(()=>renderReview([bad],[]));
 assert.throws(()=>renderReview([row,row],[]));
});
test("empty or unchanged report does not invent screenshots",()=>{
 assert.match(renderReview([{...row,status:"same"}],[]),/לא נמצאו שינויים/);
 assert.doesNotMatch(renderReview([],[]),/<img /);
});
test("writes a report into the artifact directory",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"palma-visual-"));
 try{await writeFile(join(dir,"results.json"),JSON.stringify([row]));await writeFile(join(dir,"today-mobile-after.png"),"fixture");await writeReview(dir);assert.match(await readFile(join(dir,"report.html"),"utf8"),/today-mobile-after.png/);}
 finally{await rm(dir,{recursive:true,force:true});}
});

test("acceptance report keeps actual unchanged pairs and baseline errors",()=>{
 const html=renderReview([{...row,status:"same",baselineIssue:"<unsafe>"}],["today-mobile-before.png","today-mobile-after.png"]);
 assert.match(html,/src="today-mobile-before.png"/);assert.match(html,/src="today-mobile-after.png"/);
 assert.match(html,/&lt;unsafe&gt;/);assert.doesNotMatch(html,/<unsafe>/);
});
