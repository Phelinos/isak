import site from '../src/site.js';
import {makeD1} from '../src/d1.js';

// Vercel rewrites public page paths to this server-only function.
export function originalRequest(request){
 const url=new URL(request.url);
 if(url.pathname==='/api/site'){
   const route=url.searchParams.get('__route')||'';
   if(!/^(?:poems|fiction)(?:\/[a-z0-9-]+)?$|^(?:about|login|setup|logout|admin(?:\/(?:save|delete|about))?)$/.test(route))return null;
   url.pathname='/'+route;
 }
 url.searchParams.delete('__route');
 return new Request(url,request);
}
async function handle(request){
 try{
  const normalized=originalRequest(request);
  if(!normalized)return new Response('Not found',{status:404});
  const env={DB:makeD1(process.env.D1_PROXY_URL,process.env.D1_PROXY_TOKEN),ADMIN_SETUP_CODE:process.env.ADMIN_SETUP_CODE||'',PASSWORD_ITERATIONS:600000};
  return await site.fetch(normalized,env);
 }catch(e){console.error('Portfolio configuration failed:',e?.name);return new Response('Website configuration is incomplete. Check the Vercel environment variables and Cloudflare Worker.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})}
}
export const GET=handle;
export const POST=handle;
