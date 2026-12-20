// Ephemeral, read-only request scope. Never an authorization or persistent cache.
export function createReadScope(){
 const controller=new AbortController(),inflight=new Map();
 return Object.freeze({
  signal:controller.signal,
  get active(){return !controller.signal.aborted},
  close(){controller.abort();inflight.clear();},
  read(key,fetcher){
   if(controller.signal.aborted)return Promise.reject(new DOMException("Aborted","AbortError"));
   if(inflight.has(key))return inflight.get(key);
   const p=Promise.resolve().then(()=>{
    if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");
    return fetcher(controller.signal);
   }).then(value=>{
    if(controller.signal.aborted)throw new DOMException("Aborted","AbortError");
    return value;
   }).finally(()=>{if(inflight.get(key)===p)inflight.delete(key)});
   inflight.set(key,p);return p;
  }
 });
}
// Attach both rejection handlers immediately, even when secondary finishes first.
export function startCascade(scope,primary,secondary){
 const settle=p=>p.then(value=>({ok:true,value}),error=>({ok:false,error}));
 return Object.freeze({primary:settle(scope.read("primary",primary)),secondary:settle(scope.read("secondary",secondary))});
}
