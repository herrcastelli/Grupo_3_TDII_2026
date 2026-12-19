import { env } from 'cloudflare:workers';
export async function GET(_request:Request,{params}:{params:Promise<{key:string}>}){
  const {key}=await params;if(!/^product-[a-f0-9-]{36}$/.test(key))return new Response('No encontrada',{status:404});
  const image=await env.BUCKET.get(key);if(!image)return new Response('No encontrada',{status:404});
  return new Response(image.body,{headers:{'Content-Type':image.httpMetadata?.contentType||'image/jpeg','Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'}});
}
