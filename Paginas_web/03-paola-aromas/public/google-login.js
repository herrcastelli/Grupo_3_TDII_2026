(() => {
  let loader;
  function loadGoogle(){
    if(window.google?.accounts?.id)return Promise.resolve();
    if(!loader)loader=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
      script.onload=resolve;script.onerror=()=>{loader=null;script.remove();reject(Error('No se pudo cargar Google. Revisá tu conexión y volvé a intentar.'));};document.head.append(script);
    });return loader;
  }
  const previous=showSpace;
  showSpace=async function(intent){
    if(account||visitor)return previous(intent);
    modal('<h2>Tu cuenta en Paola Aromas</h2><p>Registrate o iniciá sesión con tu cuenta de Google para ver tus pedidos y guardar tus favoritos.</p><div id="googleSignIn"></div><p id="googleLoginStatus" role="status">Preparando el acceso seguro…</p><button id="retryGoogle" hidden>Volver a intentar</button>');
    const mount=$('#googleSignIn'),status=$('#googleLoginStatus');
    try{
      const config=await api('/api/auth/google');await loadGoogle();
      if(!mount.isConnected)return;
      window.google.accounts.id.initialize({client_id:config.clientId,nonce:config.nonce,auto_select:false,ux_mode:'popup',callback:async response=>{
        if(!mount.isConnected)return;
        status.textContent='Validando tu cuenta…';
        try{await api('/api/auth/google','POST',{credential:response.credential});location.assign('/?account=signin');}
        catch(error){status.textContent=error.message;$('#retryGoogle').hidden=false;}
      }});
      window.google.accounts.id.renderButton(mount,{theme:'outline',size:'large',text:intent==='register'?'signup_with':'continue_with',shape:'pill',locale:'es',width:280});
      status.textContent='Se abrirá Google para que elijas tu cuenta.';
    }catch(error){if(status.isConnected){status.textContent=error.message;$('#retryGoogle').hidden=false;}}
    if($('#retryGoogle'))$('#retryGoogle').onclick=()=>showSpace(intent);
  };
  // Replace customer logout navigation with a same-origin POST, including account forms.
  document.addEventListener('click',async event=>{
    const link=event.target.closest?.('[data-google-logout]');
    if(!link)return;event.preventDefault();
    try{await api('/api/auth/logout','POST',{});window.google?.accounts?.id.disableAutoSelect();location.assign('/');}catch(error){toast(error.message);}
  });
})();
