// D1-compatible client used only in Vercel's server function.
export function makeD1(url,token,fetcher=fetch){
 if(!url||!token||token.length<32)throw new Error('D1_PROXY_URL and D1_PROXY_TOKEN must be configured.');
 const endpoint=new URL('/query',url);
 if(endpoint.protocol!=='https:')throw new Error('D1_PROXY_URL must use HTTPS.');
 async function send(body){
   const response=await fetcher(endpoint,{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new Error('Database connector returned '+response.status);
   const data=await response.json();if(!Object.hasOwn(data,'result'))throw new Error('Database returned an invalid response');
   return data.result;
 }
 class Query{
   constructor(sql,params=[]){this.sql=sql;this.params=params}
   bind(...params){return new Query(this.sql,params)}
   first(){return send({mode:'first',query:this.toJSON()})}
   all(){return send({mode:'all',query:this.toJSON()})}
   run(){return send({mode:'run',query:this.toJSON()})}
   toJSON(){return {sql:this.sql,params:this.params}}
 }
 return {prepare:sql=>new Query(sql),batch:qs=>send({mode:'batch',queries:qs.map(q=>q.toJSON())})};
}
