// A static environment declaration, never inferred from account or route content.
export function previewAnnouncement(href){
 if(!["./marketing/","../../marketing/"].includes(href))throw new TypeError("Unapproved preview destination");
 return '<aside class="palma-announcement" id="palma-announcement" aria-label="סביבת התנסות"><p>סביבת התנסות. אין להזין מידע אמיתי. שינויים זמניים בלבד.</p><a href="'+href+'">לאתר פאלמה</a></aside>';
}
export function measureAnnouncement(doc=document){
 const bar=doc.getElementById("palma-announcement");if(!bar)return ()=>{};
 const win=doc.defaultView;
 // Keep the intrinsic minimum independent of the measured shell offset. Feeding the measured height back into min-height causes cumulative rounding at fractional device scales.
 const measure=()=>{const height=bar.getBoundingClientRect().height;if(height>0&&Number.isFinite(height)){const value=height.toFixed(3)+"px";if(doc.documentElement.style.getPropertyValue("--palma-announcement-height")!==value)doc.documentElement.style.setProperty("--palma-announcement-height",value);}};
 measure();win.addEventListener("resize",measure);const observer=typeof win.ResizeObserver==="function"?new win.ResizeObserver(measure):null;observer?.observe(bar);
 return ()=>{observer?.disconnect();win.removeEventListener("resize",measure);};
}
