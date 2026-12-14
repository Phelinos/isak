import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import site from '../src/site.js';
import proxy from '../cloudflare/index.js';
import {makeD1} from '../src/d1.js';
import {originalRequest} from '../api/site.js';

function makeStore(){
 const sql=new DatabaseSync(':memory:');
 const apply=async()=>{for(const f of ['0000_writing.sql','0001_categories.sql','0002_password_iterations.sql'])sql.exec(await readFile('cloudflare/migrations/'+f,'utf8'));};
 class Query{
  constructor(query,args=[]){this.query=query;this.args=args}
  bind(...args){return new Query(this.query,args)}
  async first(){return sql.prepare(this.query).get(...this.args)||null}
  async all(){return {results:sql.prepare(this.query).all(...this.args)}}
  async run(){return {meta:sql.prepare(this.query).run(...this.args)}}
 }
 const DB={prepare:q=>new Query(q),batch:async qs=>{sql.exec('BEGIN');try{const r=[];for(const q of qs)r.push(await q.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}};
 return {DB,sql,apply};
}
const token='test-only-token-00000000000000000000000000';
const base='https://portfolio.example.test';
const {DB,sql,apply}=makeStore();await apply();
let unauthorized=await proxy.fetch(new Request('https://db.example.test/query',{method:'POST',body:'{}'}),{DB,D1_PROXY_TOKEN:token});
assert.equal(unauthorized.status,401);
const fetcher=(url,options)=>proxy.fetch(new Request(url,options),{DB,D1_PROXY_TOKEN:token});
const env={DB:makeD1('https://db.example.test',token,fetcher),PASSWORD_ITERATIONS:600000};
const request=(path,opt={})=>site.fetch(new Request(base+path,opt),env);
const post=(path,fields,cookie='',origin=base)=>request(path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded',...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(fields)});

let r=await request('/poems');assert.equal(r.status,200);assert.match(await r.text(),/The room after rain/);
r=await request('/fiction');assert.equal(r.status,200);assert.match(await r.text(),/The last train/);
r=await request('/about');assert.equal(r.status,200);
r=await request('/admin');assert.equal(r.headers.get('Location'),'/login');
r=await request('/login');let page=await r.text();assert.match(page,/Create the first and only administrator/);assert.doesNotMatch(page,/name="setup_code"/);
r=await post('/setup',{username:'writer',password:'test-password-long',confirm:'test-password-long'});assert.equal(r.status,303);let cookie=r.headers.get('Set-Cookie').split(';')[0];
assert.ok(r.headers.get('Set-Cookie').includes('HttpOnly'));assert.equal(sql.prepare('SELECT iterations FROM admin').get().iterations,600000);
assert.notEqual(sql.prepare('SELECT password_hash FROM admin').get().password_hash,'test-password-long');
r=await post('/setup',{username:'second',password:'other-password-long',confirm:'other-password-long'});assert.equal(r.headers.get('Location'),'/login');assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM admin').get().n,1);
r=await request('/login');assert.match(await r.text(),/Sign in to manage your writing/);
r=await request('/admin',{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.match(await r.text(),/The room after rain/);
r=await post('/admin/save',{category:'poems',title:'Test <poem>',body:'One\n\nTwo <script>',status:'published',date:'2026-12-14'},cookie);assert.equal(r.status,303);
r=await request('/poems');page=await r.text();assert.match(page,/Test &lt;poem&gt;/);assert.match(page,/One\n\nTwo &lt;script&gt;/);
r=await post('/admin/save',{category:'fiction',title:'My story',body:'An original story',status:'published'},cookie);assert.equal(r.status,303);
r=await request('/fiction');assert.match(await r.text(),/My story/);
r=await request('/poems');assert.doesNotMatch(await r.text(),/My story/);
r=await post('/admin/save',{category:'poems',title:'Secret draft',body:'unpublished',status:'draft'},cookie);assert.equal(r.status,303);
r=await request('/poems');assert.doesNotMatch(await r.text(),/Secret draft/);
r=await post('/admin/delete',{category:'poems',id:'the-room-after-rain'},cookie);assert.equal(r.status,303);
r=await request('/poems');assert.doesNotMatch(await r.text(),/The room after rain/);
r=await post('/admin/about',{heading:'My profile',body:'My biography'},cookie);assert.equal(r.status,303);
r=await request('/about');assert.match(await r.text(),/My biography/);
r=await post('/admin/about',{heading:'Forged',body:'wrong'},cookie,'https://evil.example.test');assert.equal(r.status,403);
r=await post('/logout',{},cookie);assert.equal(r.status,303);
r=await request('/admin',{headers:{Cookie:cookie}});assert.equal(r.headers.get('Location'),'/login');
r=await post('/login',{username:'writer',password:'incorrect'});assert.equal(r.status,401);
r=await post('/login',{username:'writer',password:'test-password-long'});assert.equal(r.status,303);
r=await post('/login',{username:'second',password:'other-password-long'});assert.equal(r.status,401);
// Vercel URL rewrite adapter preserves original path, query, method and form body.
let req=originalRequest(new Request(base+'/api/site?__route=admin/save&section=fiction',{method:'POST',headers:{Origin:base},body:new URLSearchParams({title:'Example'})}));assert.equal(new URL(req.url).pathname,'/admin/save');assert.equal(new URL(req.url).searchParams.get('section'),'fiction');assert.equal((await req.formData()).get('title'),'Example');
// Optional setup code on a fresh database.
const another=makeStore();await another.apply();
const env2={DB:another.DB,ADMIN_SETUP_CODE:'my-private-setup-code',PASSWORD_ITERATIONS:600000};
const req2=(path,opt={})=>site.fetch(new Request(base+path,opt),env2);
r=await req2('/login');assert.match(await r.text(),/name="setup_code"/);
const setup2=(code)=>req2('/setup',{method:'POST',headers:{Origin:base},body:new URLSearchParams({username:'owner',password:'other-test-password',confirm:'other-test-password',setup_code:code})});
r=await setup2('wrong');assert.equal(r.status,403);r=await setup2('my-private-setup-code');assert.equal(r.status,303);
const home=await readFile('public/index.html','utf8');for(const p of ['poems','fiction','about','login'])assert.match(home,new RegExp('href="/'+p+'"'));
console.log('PASS: Cloudflare proxy, first-account-only registration, optional setup code, PBKDF2, session cookies, CSRF, publishing, drafts, deletion, About, independent fiction, routing, and homepage navigation.');
