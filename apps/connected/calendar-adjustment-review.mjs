// One review/confirmation lifecycle for both calendar instruments.
// A receipt acknowledges the historic operation, never the latest calendar state.
export const sameInstant=(a,b)=>Number.isFinite(Date.parse(a))&&Date.parse(a)===Date.parse(b);
export function mountCalendarAdjustmentReview(host,{title,options,empty,api,current,onReload,mount,prepare,previewPath,applyPath,confirmLabel,reviewText,savingText}){
 const doc=host.ownerDocument,win=doc.defaultView;
 let disposed=false,disposeView=null,busy=false,finish=null,attempt=null,epoch=0;
 const valid=()=>!disposed&&current()&&host.isConnected&&!doc.hidden;
 const el=(tag,value)=>{const e=doc.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
 const btn=(label,fn,kind="quiet")=>{const e=el("button",label);e.type="button";e.className=kind;e.addEventListener("click",fn);return e;};
 const root=el("section"),picker=el("div"),instrument=el("div"),review=el("div"),status=el("p");
 status.setAttribute("role","status");root.append(el("h3",title),picker,instrument,review,status);host.replaceChildren(root);
 function clear(){epoch++;attempt=null;finish?.(false);finish=null;busy=false;disposeView?.();disposeView=null;instrument.replaceChildren();review.replaceChildren();status.textContent="";}
 function disable(v){for(const b of picker.querySelectorAll("button"))b.disabled=v;}
 function select(option){
  if(!valid()||busy)return;clear();disable(false);
  disposeView=mount(instrument,option,valid,async snapshot=>{
   if(!valid()||busy||!snapshot.changed)return false;
   busy=true;disable(true);review.replaceChildren();status.textContent="בודק התנגשויות ביומן האישי.";
   const t=++epoch;
   try{
    const spec=prepare(option,snapshot),r=await api(previewPath,spec.base);
    if(!valid()||t!==epoch)return false;
    if(r?.coverage!=="own_workspace_calendar_only"||!spec.matchesPreview(r)||!Number.isSafeInteger(r.conflicts)||r.conflicts<0||typeof r.revision!=="string"||!/^[a-f0-9]{64}$/.test(r.revision))throw Error("Invalid preview");
    if(r.conflicts){status.textContent="נמצאה התנגשות. לא ניתן לשמור שינוי זה.";return false;}
    const payload=Object.freeze({...spec.base,request:win.crypto.randomUUID(),revision:r.revision,confirmed:true});
    return await new Promise(resolve=>{
     finish=resolve;status.textContent="לא נמצאו התנגשויות ביומן האישי. זמינות חיצונית לא נבדקה.";
     const end=(ok,message)=>{
      finish=null;attempt=null;resolve(ok);busy=false;review.replaceChildren();onReload(message);
     };
     const back=btn("חזרה לעריכה",()=>{if(!valid()||t!==epoch||attempt)return;review.replaceChildren();status.textContent="";finish=null;resolve(false);});
     const confirm=btn(confirmLabel,async()=>{
      if(!valid()||t!==epoch||confirm.disabled)return;
      confirm.disabled=true;back.disabled=true;const reload=review.querySelector("[data-reload]");if(reload)reload.disabled=true;attempt=payload;status.textContent=savingText;
      let out;
      try{
       out=await api(applyPath,payload);
       if(!valid()||t!==epoch)return;
       if(out?.status!=="applied"||!spec.matchesReceipt(out)){
        if(!["stale","conflict","unchanged"].includes(out?.status))throw Error("Invalid receipt");
       }
      }catch{
       if(!valid()||t!==epoch)return;
       status.textContent="השמירה לא אומתה. אפשר לבדוק שוב את אותה הפעולה או לטעון מחדש את היומן.";
       confirm.textContent="בדיקת אותה שמירה מחדש";confirm.disabled=false;if(reload)reload.disabled=false;
       if(!review.querySelector("[data-reload]")){
        const refresh=btn("טעינת יומן מחדש",()=>{if(!valid()||t!==epoch||confirm.disabled)return;end(false,"תוצאת הפעולה לא אומתה. טוען את מצב היומן.");});refresh.dataset.reload="true";review.append(refresh);
       }
       return;
      }
      // Reload only after releasing the editor lock. Do not treat reload failure as a write retry.
      end(out.status==="applied",out.status==="applied"?"פעולת השינוי אומתה. טוען את היומן מחדש.":"לא הוחל שינוי בבקשה זו. טוען את היומן מחדש.");
     },"primary");
     review.append(el("p",reviewText),back,confirm);
     confirm.focus({preventScroll:true});
    });
   }catch{if(valid()&&t===epoch)status.textContent="בדיקת השינוי לא אומתה. רעננו את היומן אם המועדים השתנו.";return false;}
   finally{if(!disposed&&t===epoch){busy=false;disable(false);}}
  });
 }
 for(const option of options)picker.append(btn(option.label,()=>select(option)));
 if(!options.length)picker.append(el("p",empty));
 return {busy:()=>busy,dispose(){disposed=true;clear();host.replaceChildren();}};
}
