// Semantic haptics, experimental Web adapter. No promise of physical vibration.
export const patterns=Object.freeze(Object.fromEntries(Object.entries({tap:[10],selection:[15],threshold:[18],snap:[24],release:[12],commit:[20],success:[18,45,24],warning:[30,70,30],error:[40,45,18,45,18],rewind:[24,45,12],replay:[12,45,24],cancel:[18],restore:[15,50,25],conflict:[25,60,20]}).map(([k,v])=>[k,Object.freeze(v)])));
const verified=new Set(["success","rewind","replay","restore","cancel"]);
const audible=new Set(["commit","success","warning","error","rewind","replay","cancel","restore","conflict"]);
export function experiencePreferences(v={}){
 if(!v||typeof v!=="object")v={};
 return {haptics:typeof v.haptics==="boolean"?v.haptics:v.profile!=="off"&&v.court!==true,
 sound:v.sound===true,respectSilent:v.respectSilent!==false,
 grace:v.grace===true,seconds:[3,5,10,20,30,60].includes(v.seconds)?v.seconds:5,manual:v.manual===true};
}
// An injected native adapter may report verified OS state. Web does not infer silent mode.
export function createSense({vibrate=p=>globalThis.navigator?.vibrate?.(p),play=()=>false,stopSound=()=>{},system=()=>({}),now=()=>Date.now(),visible=()=>globalThis.document?.visibilityState==="visible"}={}){
 let prefs={haptics:false,sound:false,respectSilent:true},lastH=-Infinity,lastS=-Infinity;
 function stopHaptic(){try{vibrate(0)}catch{}}
 function stopAudio(){try{stopSound()}catch{}}
 function stop(){stopHaptic();stopAudio();}
 return Object.freeze({configure(p){prefs={haptics:p?.haptics===true,sound:p?.sound===true,respectSilent:p?.respectSilent!==false};if(!prefs.haptics)stopHaptic();if(!prefs.sound)stopAudio();},stop,
 emit(event,{userInitiated=false,confirmed=false}={}){
 if(!Object.hasOwn(patterns,event)||!userInitiated||!visible()||(verified.has(event)&&!confirmed))return false;
 let state;try{state=system()??{}}catch{state={}}
 if(prefs.respectSilent&&state.silent===true){stop();return false;}
 const t=now();let accepted=false;
 if(state.haptics===false)stopHaptic();
 if(state.sound===false)stopAudio();
 if(prefs.haptics&&state.haptics!==false&&(t-lastH>=100||verified.has(event)||["error","warning","conflict"].includes(event))){
  try{if(vibrate(patterns[event])===true){lastH=t;accepted=true;}}catch{}
 }
 if(prefs.sound&&state.sound!==false&&audible.has(event)&&t-lastS>=180){
  try{if(play(event)===true){lastS=t;accepted=true;}}catch{}
 }
 return accepted;
 }});
}
// Optional short, quiet synthesized UI tones; no playback when suspended or hidden.
// Never schedule a deferred cue after resume. No OS silent-state access on Web.
export function createWebTone(){
 let context=null;const active=new Set();
 const supported=typeof (globalThis.AudioContext??globalThis.webkitAudioContext)==="function";
 function prime(){if(!supported)return false;try{const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;context??=new Audio();if(context.state==="suspended")context.resume().catch(()=>{});return true;}catch{return false;}}
 function stop(){for(const node of active){try{node.stop()}catch{}}active.clear();}
 function play(event){
  if(!context||context.state!=="running"||globalThis.document?.hidden)return false;
  const frequencies={commit:[440],success:[520,740],warning:[360,360],error:[430,285],rewind:[550,410],replay:[410,550],cancel:[360],restore:[480,660],conflict:[360,300]}[event];
  if(!frequencies)return false;stop();
  const start=context.currentTime;
  frequencies.forEach((hz,i)=>{const oscillator=context.createOscillator(),gain=context.createGain(),t=start+i*.075;
   oscillator.type="sine";oscillator.frequency.value=hz;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.025,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+.055);
   oscillator.connect(gain);gain.connect(context.destination);active.add(oscillator);oscillator.onended=()=>{active.delete(oscillator);oscillator.disconnect();gain.disconnect();};oscillator.start(t);oscillator.stop(t+.06);
  });return true;
 }
 return Object.freeze({supported,prime,play,stop});
}
