import { cookie } from '../../../google-auth-policy.mjs';
export async function POST(request:Request){
  const origin=new URL(request.url).origin;
  if(request.headers.get('origin')!==origin)return Response.json({error:'Origen no autorizado'},{status:403});
  return Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':cookie('paola_session','',origin,0)}});
}
