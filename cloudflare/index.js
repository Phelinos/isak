// Private D1 connector. The browser never receives D1_PROXY_TOKEN.
// Only the Vercel backend, which holds this secret, can use it.
const answer = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function secureEqual(a,b){
 const enc=new TextEncoder(),[x,y]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(a)),crypto.subtle.digest('SHA-256',enc.encode(b))]);
 const a1=new Uint8Array(x),b1=new Uint8Array(y);let d=0;for(let i=0;i<a1.length;i++)d|=a1[i]^b1[i];return d===0;
}
function prepared(db,q){
 if(!q||typeof q.sql!=='string'||q.sql.length>6000||!Array.isArray(q.params)||q.params.length>50||q.params.some(p=>p!==null&&typeof p!=='string'&&typeof p!=='number'))throw new Error('Invalid query');
 if(!/^(SELECT|INSERT|UPDATE|DELETE)\b/i.test(q.sql.trim()))throw new Error('Unsupported statement');
 return db.prepare(q.sql).bind(...q.params);
}
export default {async fetch(request,env){
 if(new URL(request.url).pathname!=='/query'||request.method!=='POST')return answer({error:'Not found'},404);
 const secret=env.D1_PROXY_TOKEN,authorization=request.headers.get('Authorization')||'';
 if(typeof secret!=='string'||secret.length<32||!await secureEqual(authorization,'Bearer '+secret))return answer({error:'Unauthorized'},401);
 try{
  const raw=await request.text();
  if(raw.length>800000)return answer({error:'Request too large'},413);
  const operation=JSON.parse(raw);
  if(operation.mode==='batch'){
   if(!Array.isArray(operation.queries)||operation.queries.length<1||operation.queries.length>10)return answer({error:'Invalid batch'},400);
   const result=await env.DB.batch(operation.queries.map(q=>prepared(env.DB,q)));
   return answer({result});
  }
  const q=prepared(env.DB,operation.query);
  if(!['first','all','run'].includes(operation.mode))return answer({error:'Invalid operation'},400);
  const result=await q[operation.mode]();
  return answer({result});
 }catch(e){console.error('D1 request failed:',e?.name);return answer({error:'Database request failed'},500)}
}};
