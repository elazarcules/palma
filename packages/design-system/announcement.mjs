// A static environment declaration, never inferred from account or route content.
export function previewAnnouncement(href){
 if(!["./marketing/","../../marketing/"].includes(href))throw new TypeError("Unapproved preview destination");
 return '<aside class="palma-announcement" id="palma-announcement" aria-label="סביבת התנסות"><p>סביבת התנסות. אין להזין מידע אמיתי. שינויים זמניים בלבד.</p><a href="'+href+'">לאתר פאלמה</a></aside>';
}
export function measureAnnouncement(doc=document){
 const bar=doc.getElementById("palma-announcement");if(!bar)return ()=>{};
 const win=doc.defaultView;
 const measure=()=>doc.documentElement.style.setProperty("--palma-announcement-height",Math.ceil(bar.getBoundingClientRect().height)+"px");
 measure();win.addEventListener("resize",measure);const observer=typeof win.ResizeObserver==="function"?new win.ResizeObserver(measure):null;observer?.observe(bar);
 return ()=>{observer?.disconnect();win.removeEventListener("resize",measure);};
}
