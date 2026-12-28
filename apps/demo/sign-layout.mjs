import {createField as createLayoutField} from "../../packages/design-system/sign-layout.mjs";
export {UNIT,TYPES,moveField,issues} from "../../packages/design-system/sign-layout.mjs";
export const FIXTURE=Object.freeze([
 Object.freeze({id:"d1000000-0000-0000-0000-000000000001",principalId:"d2000000-0000-0000-0000-000000000001",stage:1,profile:"electronic_intent"}),
 Object.freeze({id:"d1000000-0000-0000-0000-000000000002",principalId:"d2000000-0000-0000-0000-000000000002",stage:2,profile:"electronic_intent"})
]);
export function createField(input){return createLayoutField(input,FIXTURE,2);}
