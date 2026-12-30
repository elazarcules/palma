// Compares the engine with cases from interest_reference.py, which shares no code with it.
import {readFileSync} from "node:fs";
import {shekelInterest} from "../interest.mjs";
const cases=JSON.parse(readFileSync(process.argv[2],"utf8"));let bad=0;
for(const [input,want] of cases){const r=shekelInterest(input),got=r.ok?{...r.balance,overpaid:r.overpaid}:r;
 if(JSON.stringify(got)!==JSON.stringify(want)&&++bad<4)console.error(JSON.stringify({input:{...input,shekelRates:"-",lateFeeRates:"-"},got,want}));}
console.log(`${cases.length} random cases, ${bad} differences`);
if(bad||cases.length<1000)process.exitCode=1;
