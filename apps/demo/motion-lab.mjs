const $=id=>document.getElementById(id),root=document.documentElement,comparison=$('comparison');
let active=false;
// Constant synthetic markup only: no user data, network, or persistence.
const templates={
 surface:'<h3>היום שלך</h3><div class="hero"><p>המשימה הבאה</p><strong>הכנה לדיון</strong></div><div class="sheet" data-open="false"><h4>סדר היום</h4><div class="row"><span>הכנה לדיון</span><time>09:00</time></div><div class="row"><span>פגישת דוגמה</span><time>11:00</time></div><div class="row"><span>סקירת מסמך</span><time>13:00</time></div></div>',
 selection:'<h3>יומן · דצמבר</h3><div class="week"><div class="marker" data-end="false" aria-hidden="true"></div></div><div class="row"><span>יום נבחר</span><strong class="selected">20.12</strong></div><p>תאריך דוגמה בלבד</p>',
 data:'<h3>שעות עבודה · דוגמה</h3><p>סך הכל · ארבעה שבועות</p><div class="metric">46 שעות</div><div class="chart" aria-hidden="true"><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div></div><p>סקאלה: 0–20 שעות לשבוע</p><p class="values">שבועות: 8, 13, 10, 15 שעות</p>'
};
function render(){
 active=false;const recipe=$('recipe').value;comparison.dataset.recipe=recipe;
 for(const stage of comparison.querySelectorAll('.stage')){
  stage.innerHTML=templates[recipe];
  if(recipe==='selection'){const week=stage.querySelector('.week');for(let i=0;i<7;i++){const day=document.createElement('span');day.className='day';day.textContent=20+i;day.dataset.active=String(i===0);week.append(day);}}
 }
 apply();
}
function apply(){
 const recipe=$('recipe').value;
 for(const stage of comparison.querySelectorAll('.stage')){
  if(recipe==='surface'){stage.querySelector('.sheet').dataset.open=String(active);stage.querySelector('.hero').inert=active;}
  if(recipe==='selection'){stage.querySelector('.marker').dataset.end=String(active);stage.querySelector('.selected').textContent=active?'25.12':'20.12';stage.querySelectorAll('.day').forEach((day,i)=>day.dataset.active=String(i===(active?5:0)));}
  if(recipe==='data'){stage.querySelectorAll('.bar').forEach(bar=>bar.dataset.end=String(active));stage.querySelector('.metric').textContent=active?'52 שעות':'46 שעות';stage.querySelector('.values').textContent=active?'שבועות: 14, 9, 17, 12 שעות':'שבועות: 8, 13, 10, 15 שעות';}
 }
 $('status').textContent=active?'מצב יעד':'מצב ראשוני';
}
function preferences(){root.dataset.theme=$('theme').value;root.dataset.motion=$('reduce').checked?'reduce':'normal';root.dataset.speed=$('speed').value;comparison.dir=$('direction').value;comparison.dataset.width=$('width').value;}
$('recipe').addEventListener('change',render);
for(const id of ['theme','reduce','speed','direction','width'])$(id).addEventListener('change',preferences);
$('toggle').addEventListener('click',()=>{active=!active;apply();});
$('reset').addEventListener('click',()=>{active=false;apply();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const a of document.getAnimations())if(a.playState==='running')a.finish();});
preferences();render();
