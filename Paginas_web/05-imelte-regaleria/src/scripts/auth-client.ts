import { supabase as client } from './supabase';
import './orders-client';
import './storefront';
const url=import.meta.env.PUBLIC_SUPABASE_URL;
const key=import.meta.env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const login=document.querySelector<HTMLButtonElement>('#google-login');
const logout=document.querySelector<HTMLButtonElement>('#account-logout');
const status=document.querySelector<HTMLElement>('#account-status');
const accountOpen=document.querySelector<HTMLButtonElement>('#account-open');
const accountIntro=document.querySelector<HTMLElement>('#account-intro');
if(login && logout && status && accountOpen && accountIntro){
 if(!url||!key){status.textContent='El acceso todavía no está configurado.';login.disabled=true;}
 else{

  let inProgress=false; const oauthFailed=new URLSearchParams(location.search).has('error');
  const showError=()=>{status.textContent='No pudimos iniciar sesión. Intentá nuevamente.';login.disabled=false;inProgress=false;};
  const update=async()=>{
   try{
    const {data:{user},error}=await client.auth.getUser();
    // Un usuario devuelto por el servicio confirma la identidad; no asigna roles ni permisos administrativos.
    if(user&&!error){login.hidden=true;logout.hidden=false;status.textContent='Sesión iniciada como '+(user.email||'cliente')+'.';accountOpen.setAttribute('aria-label','Abrir mi cuenta');accountIntro.textContent='Tu cuenta está conectada. Consultá tus pedidos y su estado desde aquí.';}
    else{login.hidden=false;logout.hidden=true;status.textContent=oauthFailed?'El acceso fue cancelado o no pudo completarse. Intentá nuevamente.':'';accountOpen.setAttribute('aria-label','Iniciar sesión');accountIntro.textContent='Accedé a Imelte Regalería con tu cuenta de Google.';}
    login.disabled=false;
   }catch{showError();}
  };
  login.disabled=true;
  login.onclick=async()=>{
   if(inProgress)return;
   inProgress=true;login.disabled=true;status.textContent='Abriendo Google…';
   try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/'}});if(error)showError();}catch{showError();}
  };
  logout.onclick=async()=>{
   logout.disabled=true;
   try{const {error}=await client.auth.signOut({scope:'local'});if(error){status.textContent='No pudimos cerrar la sesión. Intentá nuevamente.';}else{await update();status.textContent='Sesión cerrada.';}}
   catch{status.textContent='No pudimos cerrar la sesión. Intentá nuevamente.';}
   finally{logout.disabled=false;}
  };
  client.auth.onAuthStateChange(()=>{setTimeout(()=>{void update();},0);});
  void update();
  const params=new URLSearchParams(location.search);
  if(params.has('error')){status.textContent='El acceso fue cancelado o Google no pudo completarlo. Podés intentarlo nuevamente.';history.replaceState({},'',location.pathname);const dialog=document.querySelector<HTMLDialogElement>('#account-dialog');if(dialog&&!dialog.open)dialog.showModal();}
 }
}
