import {decorateAction} from "./symbols.mjs";
// Shared composer presentation, not a transport. Domain-specific validation and
// explicit submit remain in the caller. No draft storage or automatic send.
export function conversationInput(doc,input,{sendLabel,leading=null}={}){
 if(typeof sendLabel!=="string"||!sendLabel.trim())throw new TypeError("Missing accessible send label");
 const row=doc.createElement("div"),send=doc.createElement("button");row.className="palma-conversation-input";send.className="primary";send.type="submit";send.textContent=sendLabel;
 decorateAction(send,{kind:"primary",symbol:"send",iconOnly:true});
 if(leading)row.append(leading);row.append(input,send);
 return Object.freeze({row,send});
}
