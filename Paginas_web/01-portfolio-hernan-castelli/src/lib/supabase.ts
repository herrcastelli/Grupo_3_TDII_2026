import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url,key,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}}) : null;
export async function googleSignInAvailable():Promise<boolean>{
 if(!url||!key)return false;
 const response=await fetch(`${url}/auth/v1/settings`,{headers:{apikey:key},signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw new Error('No se pudo verificar el inicio de sesión. Volvé a intentarlo.');
 const data=await response.json();return data.external?.google===true;
}
export type Project = {id:string;title:string;description:string;category:string;url:string;image_url:string;tags:string[];published:boolean;created_at?:string};
