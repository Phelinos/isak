const H = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' data:; font-src 'self'; form-action 'self'; frame-ancestors 'self'"};
const cookieName='__Host-isak_admin';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hex = b => Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const bytes = s => Uint8Array.from(s.match(/../g)||[],v=>parseInt(v,16));
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const passwordHash = async (password,salt,iterations=100000) => {
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations,hash:'SHA-256'},key,256));
};
function equal(a,b){if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
const response=(body,status=200,extra={})=>new Response(body,{status,headers:{...H,...extra}});
const redirect=(url,headers={})=>new Response(null,{status:303,headers:{Location:url,'Cache-Control':'no-store',...headers}});
const dateLabel = s => s ? new Date(s+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}) : '';
const moon='<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14a8.7 8.7 0 0 1-10.5-10.5A8.8 8.8 0 1 0 20.5 14Z"/></svg>';
const sun='<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>';
function layout(title,body,admin=false,active=''){
 return `<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${esc(title)} — Isak</title><script>try{if(localStorage.getItem('isak-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}</script><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/writing.css"></head><body><header class="site-header"><a href="/" class="wordmark" aria-label="Isak, home">isak<span>.</span></a><nav aria-label="Main navigation"><a class="${active==='poems'?'active-nav':''}" href="/poems">Poems</a><a class="${active==='about'?'active-nav':''}" href="/about">About me</a><a class="${active==='fiction'?'active-nav':''}" href="/fiction">Fiction</a></nav><button class="theme" id="theme" type="button" aria-label="Switch to dark theme">${moon}${sun}</button></header><main class="writing-main">${body}</main><footer><a href="/" class="wordmark" aria-label="Isak, home">isak<span>.</span></a><p>Personal portfolio</p><a class="utility" href="${admin?'/admin':'/login'}">${admin?'Manage website':'Sign in'}</a></footer><script src="/page.js"></script></body></html>`;
}
const sampleTitle='The room after rain';
const sampleBody='The window holds the afternoon,\nits light a quiet silver thread.\nThe rain has left the street alone,\nand every sound has gone to bed.\n\nI sit where nothing asks of me,\nwhere hours slip without a name.\nThe world goes on beyond the glass,\nand I remain, and I remain.';
async function seed(db){
 const now=Date.now();
 if(!await db.prepare("SELECT value FROM meta WHERE key='sample-seeded'").first()){
  await db.batch([
   db.prepare("INSERT OR IGNORE INTO poems (id,title,body,poem_date,status,sample,created_at,updated_at,category) SELECT ?,?,?,NULL,'published',1,?,?,'poems' WHERE NOT EXISTS (SELECT 1 FROM meta WHERE key='sample-seeded')").bind('the-room-after-rain',sampleTitle,sampleBody,now,now),
   db.prepare("INSERT OR IGNORE INTO meta (key,value) VALUES ('sample-seeded','1')")
  ]);
 }
 if(!await db.prepare("SELECT value FROM meta WHERE key='fiction-sample-seeded'").first()){
  await db.batch([
   db.prepare("INSERT OR IGNORE INTO poems (id,title,body,poem_date,status,sample,created_at,updated_at,category) SELECT ?,?,?,NULL,'published',1,?,?,'fiction' WHERE NOT EXISTS (SELECT 1 FROM meta WHERE key='fiction-sample-seeded')").bind('the-last-train','The last train','The station was empty when the last train arrived. Beyond the yellow lamplight, the streets lay still, almost forgotten.\n\nHe stepped onto the platform with a letter in his coat pocket. It was addressed to a house that no longer stood. He had carried it for seven years.\n\nTonight, for reasons he could not explain, he decided to open it.',now,now),
   db.prepare("INSERT OR IGNORE INTO meta (key,value) VALUES ('fiction-sample-seeded','1')")
  ]);
 }
}
async function account(db){return db.prepare('SELECT username,salt,password_hash,iterations FROM admin WHERE id=1').first()}
// No ChatGPT identity is required. The first successful account insert wins.
function getCookie(req){const m=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-isak_admin=([a-f0-9]{64})(?:;|$)/);return m?.[1]||null}
async function authenticated(req,db){const token=getCookie(req);return token?!!await db.prepare('SELECT token_hash FROM sessions WHERE token_hash=? AND expires_at>?').bind(await sha(token),Date.now()).first():false}
async function createSession(db){const token=random(32),now=Date.now();await db.batch([db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),db.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES (?,?)').bind(await sha(token),now+7*86400000)]);return cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=604800'}
const categoryOf = x => x==='fiction'?'fiction':'poems';
const labels = c => c==='fiction'?{title:'Fiction',singular:'story',plural:'stories',hand:'Imagined worlds',description:'Stories, characters and places beyond the familiar.'}:{title:'Poems',singular:'poem',plural:'poems',hand:'Verses & fragments',description:'A collection of poetry, thoughts and observations.'};
function poemLabel(p,c){return p.sample?'Sample '+labels(c).singular:dateLabel(p.poem_date)}
function poemView(rows,selected,logged,c='poems'){
 const l=labels(c);
 const list=rows.map(p=>`<a class="poem-link" href="/${c}/${encodeURIComponent(p.id)}"${p.id===selected?.id?' aria-current="page"':''}><span>${esc(p.title)}</span>${poemLabel(p,c)?'<span class="poem-meta">'+esc(poemLabel(p,c))+'</span>':''}</a>`).join('');
 const body=selected?`<div class="poem-layout"><aside class="poem-list" aria-label="${l.title} collection"><h2>The collection</h2>${list}</aside><article class="poem-reader">${selected.sample?'<p class="hand">Sample '+l.singular+'</p>':''}<h2>${esc(selected.title)}</h2>${selected.poem_date?'<time class="poem-meta" datetime="'+esc(selected.poem_date)+'">'+esc(dateLabel(selected.poem_date))+'</time>':''}<div class="${c==='fiction'?'fiction-body':'poem-body'}">${esc(selected.body)}</div><div class="small-rule"></div></article></div>`:`<div class="empty-poems"><p class="hand">A blank page</p><h2>No ${l.plural} yet.</h2><p>New ${l.plural} will appear here when published.</p></div>`;
 return layout(l.title,`<section class="writing-head"><div><p class="hand">${l.hand}</p><h1>${l.title}<span>.</span></h1><p>${l.description}</p></div>${logged?'<a class="read" href="/admin?section='+c+'">Manage '+l.plural+'</a>':''}</section>${body}`,logged,c)
}
const defaultAbout={heading:'A little about me.',body:'Welcome to my corner of the internet. This is a space for my poetry, fiction, and the thoughts behind them.'};
async function getAbout(db){
 const row=await db.prepare("SELECT value FROM meta WHERE key='about'").first();
 if(!row)return defaultAbout;
 try{return JSON.parse(row.value)}catch{return defaultAbout}
}
function aboutView(about,logged){
 return layout('About me',`<section class="about-layout"><div><p class="hand">Hello, I'm Isak.</p><h1>About<br>me<span>.</span></h1><div class="green-line"></div><p class="about-note">Words, thoughts &amp;<br><em>imagined worlds.</em></p></div><div class="about-copy"><h2>${esc(about.heading)}</h2><p>${esc(about.body)}</p><div class="small-rule"></div><div class="about-links"><a class="text-link" href="/poems">Read my poems</a><a class="text-link" href="/fiction">Explore fiction</a>${logged?'<a class="read" href="/admin?section=about">Edit biography</a>':''}</div></div></section>`,logged,'about')
}
function tabs(section){return `<nav class="admin-tabs" aria-label="Content sections">${[['poems','Poems'],['fiction','Fiction'],['about','About me']].map(([id,label])=>`<a href="/admin?section=${id}"${id===section?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`}
function adminHeader(section){return `<section class="writing-head"><div><p class="hand">Your writing desk</p><h1 class="admin-title">Manage<span>.</span></h1><p>Write, edit and publish your work.</p></div><div class="admin-links"><a class="text-link" href="/${section==='about'?'about':section}">View page</a><form method="post" action="/logout"><button type="submit" class="signout">Sign out</button></form></div></section>${tabs(section)}`}
function aboutAdmin(about,notice='',error=''){
 return layout('Edit about me',`${adminHeader('about')}${notice?'<div class="notice" role="status">'+esc(notice)+'</div>':''}${error?'<div class="error" role="alert">'+esc(error)+'</div>':''}<section class="editor-form about-editor"><h2>Edit your profile</h2><form method="post" action="/admin/about"><div class="field"><label for="heading">Heading</label><input id="heading" name="heading" required maxlength="120" value="${esc(about.heading)}"></div><div class="field"><label for="body">Biography</label><textarea id="body" name="body" maxlength="30000" required>${esc(about.body)}</textarea></div><button class="read" type="submit">Save about me</button></form></section>`,true,'about')
}
function loginView(setup,error='',codeRequired=false){
  return layout(setup?'Set up your account':'Sign in',`<section class="form-panel"><p class="hand">${setup?'A quiet space of your own':'Welcome back'}</p><h1>${setup?'Create your login':'Sign in'}<span>.</span></h1>${error?'<div class="error" role="alert">'+esc(error)+'</div>':''}${`<p>${setup?'Create the first and only administrator account. Registration closes after the account is created.':'Sign in to manage your writing and profile.'}</p><form method="post" action="/${setup?'setup':'login'}"><div class="field"><label for="username">Username</label><input id="username" name="username" type="text" minlength="3" maxlength="50" autocomplete="username" required></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" maxlength="256" ${setup?'minlength="12" autocomplete="new-password"':'autocomplete="current-password"'} required></div>${setup?'<p class="form-note">Use at least 12 characters.</p><div class="field"><label for="confirm">Confirm password</label><input id="confirm" name="confirm" type="password" minlength="12" maxlength="256" autocomplete="new-password" required></div>':''}${setup&&codeRequired?'<div class="field"><label for="setup-code">Setup code</label><input type="password" id="setup-code" name="setup_code" autocomplete="off" required></div>':''}<button class="read" type="submit">${setup?'Create account':'Sign in'}</button></form>`}</section>`);
}
function adminView(rows,editing,notice='',error='',values=null,c='poems'){
 const l=labels(c),p=values||editing||{},title=p.title||'',body=p.body||'',date=p.poem_date||'',id=editing?.id||values?.id||'';
 const list=rows.map(x=>`<div class="admin-item"><a href="/admin?section=${c}&amp;edit=${encodeURIComponent(x.id)}">${esc(x.title)}</a><span class="poem-meta">${x.sample?'Sample · ':''}${x.status==='published'?'Published':'Draft'}${x.poem_date?' · '+esc(dateLabel(x.poem_date)):''}</span><a class="text-link" href="/admin?section=${c}&amp;edit=${encodeURIComponent(x.id)}">Edit</a>${x.status==='published'?' · <a class="text-link" href="/'+c+'/'+encodeURIComponent(x.id)+'">Read</a>':''}<form method="post" action="/admin/delete" data-confirm="Delete this ${l.singular} permanently?"><input type="hidden" name="category" value="${c}"><input type="hidden" name="id" value="${esc(x.id)}"><button class="danger" type="submit">Delete</button></form></div>`).join('');
 return layout('Manage '+l.plural,`${adminHeader(c)}${notice?'<div class="notice" role="status">'+esc(notice)+'</div>':''}${error?'<div class="error" role="alert">'+esc(error)+'</div>':''}<div class="admin-grid"><aside class="admin-list"><h2>My ${l.plural}</h2><a class="read" href="/admin?section=${c}">New ${l.singular}</a><div class="admin-items">${list||'<p class="form-note">Nothing written yet.</p>'}</div></aside><section class="editor-form"><h2>${editing?'Edit':'New'} ${l.singular}</h2><form method="post" action="/admin/save"><input type="hidden" name="category" value="${c}"><input type="hidden" name="id" value="${esc(id)}"><div class="field"><label for="title">Title</label><input id="title" name="title" required maxlength="200" value="${esc(title)}"></div><div class="field"><label for="date">Date (optional)</label><input id="date" type="date" name="date" value="${esc(date)}"></div><div class="field"><label for="body">${c==='fiction'?'Story':'Poem'}</label><textarea id="body" name="body" required maxlength="${c==='fiction'?200000:30000}" placeholder="Write or paste your ${l.singular}…">${esc(body)}</textarea><span class="form-note">${c==='fiction'?'Paragraph breaks are preserved.':'Line breaks and stanzas are preserved.'}</span></div><div class="form-actions"><button class="read" type="submit" name="status" value="published">Publish ${l.singular}</button><button class="secondary-button" type="submit" name="status" value="draft">Save as draft</button></div></form></section></div>`,true,c)
}
async function adminRows(db,c){return (await db.prepare('SELECT * FROM poems WHERE category=? ORDER BY updated_at DESC').bind(c).all()).results}
const ASSETS={};
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
function staticAsset(path){const b64=ASSETS[path];if(!b64)return null;const ext=path.slice(path.lastIndexOf('.'));const bytes=Uint8Array.from(atob(b64),v=>v.charCodeAt(0));return new Response(bytes,{headers:{'Content-Type':MIME[ext]||'application/octet-stream','Cache-Control':ext==='.html'?'no-store':'public, max-age=3600','X-Content-Type-Options':'nosniff'}})}
function sameOrigin(req){const origin=req.headers.get('Origin');return origin===new URL(req.url).origin}
async function rate(db){const now=Date.now();const a=await db.prepare("SELECT attempts,expires_at FROM login_limits WHERE key='login'").first();if(a&&a.expires_at>now&&a.attempts>=10)return false;await db.prepare("INSERT INTO login_limits(key,attempts,expires_at) VALUES ('login',1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END").bind(now+900000,now,now).run();return true}
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname.replace(/\/$/,'')||'/',method=req.method,db=env.DB;
 if(method==='GET'||method==='HEAD'){
  const asset=staticAsset(path==='/'?'/index.html':path);if(asset)return asset;
 }
 if(method==='POST'&&!sameOrigin(req))return response('Invalid request origin.',403);
 if(method!=='GET'&&method!=='POST')return response('Method not allowed',405);
 if(path==='/about'){
  if(method!=='GET')return response('Method not allowed',405);
  return response(aboutView(await getAbout(db),await authenticated(req,db)));
 }
 if(['/poems','/fiction'].some(p=>path===p||path.startsWith(p+'/'))){
  if(method!=='GET')return response('Method not allowed',405);
  const c=categoryOf(path.split('/')[1]),l=labels(c);
  await seed(db);
  const rows=(await db.prepare("SELECT * FROM poems WHERE status='published' AND category=? ORDER BY COALESCE(poem_date,'') DESC,created_at DESC").bind(c).all()).results;
  const id=path.split('/')[2]||null,selected=id?rows.find(x=>x.id===id):rows[0];
  if(id&&!selected)return response(layout('Not found',`<div class="empty-poems"><h2>${l.singular==='story'?'Story':'Poem'} not found.</h2><a class="text-link" href="/${c}">Back to ${l.title.toLowerCase()}</a></div>`),404);
  return response(poemView(rows,selected,await authenticated(req,db),c));
 }
 if(path==='/login'||path==='/setup'){
  if(await authenticated(req,db))return redirect('/admin');
  const existing=await account(db),setup=!existing,codeRequired=!!env.ADMIN_SETUP_CODE;
  if(method==='GET')return response(loginView(setup,'',codeRequired));
  if((setup&&path!=='/setup')||(!setup&&path!=='/login'))return redirect('/login');
  const f=await req.formData(),username=String(f.get('username')||'').trim(),password=String(f.get('password')||'');
  if(setup){
   if(codeRequired&&!equal(await sha(String(f.get('setup_code')||'')),await sha(env.ADMIN_SETUP_CODE)))return response(loginView(true,'Incorrect setup code.',true),403);
   if(!/^[a-zA-Z0-9_.-]{3,50}$/.test(username))return response(loginView(true,'Use 3–50 letters, numbers, dots, underscores or hyphens.',codeRequired),400);
   if(password.length<12||password.length>256||password!==String(f.get('confirm')||''))return response(loginView(true,'Use matching passwords of at least 12 characters.',codeRequired),400);
   const salt=random(16),iterations=Number(env.PASSWORD_ITERATIONS)||100000,hash=await passwordHash(password,salt,iterations);
   const result=await db.prepare('INSERT OR IGNORE INTO admin (id,username,salt,password_hash,iterations) VALUES (1,?,?,?,?)').bind(username,salt,hash,iterations).run();
   if(result.meta.changes!==1)return redirect('/login');
  }else{
   if(!await rate(db))return response(loginView(false,'Too many attempts. Try again in 15 minutes.'),429);
   const hash=await passwordHash(password.slice(0,256),existing.salt,existing.iterations||100000);
   if(username!==existing.username||password.length>256||!equal(hash,existing.password_hash))return response(loginView(false,'Incorrect username or password.'),401);
   const target=Number(env.PASSWORD_ITERATIONS)||100000;
   if(target>existing.iterations){const salt=random(16),hash=await passwordHash(password,salt,target);await db.prepare('UPDATE admin SET salt=?,password_hash=?,iterations=? WHERE id=1').bind(salt,hash,target).run()}
   await db.prepare("DELETE FROM login_limits WHERE key='login'").run();
  }
  return redirect('/admin',{'Set-Cookie':await createSession(db)});
 }
 if(path==='/logout'&&method==='POST'){
  const token=getCookie(req);if(token)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(token)).run();
  return redirect('/poems',{'Set-Cookie':cookieName+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'});
 }
 if(path==='/admin'||path.startsWith('/admin/')){
  if(!await authenticated(req,db))return redirect('/login');
  await seed(db);
  if(method==='GET'&&path==='/admin'){
   const section=url.searchParams.get('section')||'poems';
   if(section==='about')return response(aboutAdmin(await getAbout(db),url.searchParams.get('notice')==='saved'?'About me updated.':''));
   const c=categoryOf(section),l=labels(c),rows=await adminRows(db,c),edit=url.searchParams.get('edit'),p=rows.find(x=>x.id===edit);
   const notes={published:`${l.singular==='story'?'Story':'Poem'} published.`,draft:'Draft saved.',deleted:'Deleted.'};
   return response(adminView(rows,p,notes[url.searchParams.get('notice')]||'','',null,c))
  }
  if(method==='POST'&&path==='/admin/about'){
   const f=await req.formData(),heading=String(f.get('heading')||'').trim(),body=String(f.get('body')||'').replace(/\r\n?/g,'\n');
   if(!heading||heading.length>120||!body.trim()||body.length>30000)return response(aboutAdmin({heading,body},'','Enter a valid heading and biography.'),400);
   await db.prepare("INSERT INTO meta(key,value) VALUES ('about',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(JSON.stringify({heading,body})).run();
   return redirect('/admin?section=about&notice=saved');
  }
  if(method==='POST'&&path==='/admin/delete'){
   const f=await req.formData(),c=categoryOf(f.get('category'));await db.prepare('DELETE FROM poems WHERE id=? AND category=?').bind(String(f.get('id')||''),c).run();return redirect('/admin?section='+c+'&notice=deleted')
  }
  if(method==='POST'&&path==='/admin/save'){
   const f=await req.formData(),c=categoryOf(f.get('category')),l=labels(c),rows=await adminRows(db,c),id=String(f.get('id')||''),title=String(f.get('title')||'').trim(),body=String(f.get('body')||'').replace(/\r\n?/g,'\n'),date=String(f.get('date')||''),status=String(f.get('status')||''),p=rows.find(x=>x.id===id);
   if(!title||title.length>200||!body.trim()||body.length>(c==='fiction'?200000:30000)||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))||!['draft','published'].includes(status)||(id&&!p))return response(adminView(rows,p,'','Enter a valid title and '+l.singular+'.',{id,title,body,poem_date:date},c),400);
   const now=Date.now();
   if(p)await db.prepare('UPDATE poems SET title=?,body=?,poem_date=?,status=?,sample=0,updated_at=? WHERE id=? AND category=?').bind(title,body,date||null,status,now,id,c).run();
   else {const slug=title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)||l.singular;await db.prepare('INSERT INTO poems (id,title,body,poem_date,status,sample,created_at,updated_at,category) VALUES (?,?,?,?,?,0,?,?,?)').bind(slug+'-'+random(4),title,body,date||null,status,now,now,c).run()}
   return redirect('/admin?section='+c+'&notice='+status);
  }
 }
 return response(layout('Page not found','<div class="empty-poems"><h2>Page not found.</h2><a href="/" class="text-link">Back to home</a></div>'),404)
}
export default {async fetch(req,env){try{return await handle(req,env)}catch(e){console.error('Writing site request failed',e?.message);return response(layout('Something went wrong','<div class="empty-poems"><h2>Something went wrong.</h2><p>Please try again in a moment.</p></div>'),500)}}};
