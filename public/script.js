const root=document.documentElement,theme=document.getElementById('theme');
function syncTheme(){const dark=root.dataset.theme==='dark';theme.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');theme.setAttribute('aria-pressed',String(dark));}
syncTheme();
theme.addEventListener('click',()=>{const next=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=next;try{localStorage.setItem('isak-theme',next)}catch(e){}syncTheme()});
const dialog=document.getElementById('coming');let origin;
document.querySelectorAll('[data-page]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();origin=a;document.getElementById('coming-title').textContent=a.dataset.page;dialog.showModal()}));
dialog.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>dialog.close()));
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>origin?.focus());
document.getElementById('back-top').addEventListener('click',e=>{e.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})});
