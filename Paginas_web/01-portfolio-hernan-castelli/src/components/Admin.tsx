import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { ArrowLeft, LogOut, Plus, Pencil, Trash2, ShieldCheck, Upload, Save } from 'lucide-react';
import { supabase, googleSignInAvailable } from '../lib/supabase';
import type { Project } from '../lib/supabase';
import { isAllowedAdmin, safeWebUrl, ADMIN_EMAIL } from '../lib/policy.mjs';

const blank = {title:'',description:'',category:'Sitio web',url:'',image_url:'',tags:[] as string[],published:false};
export default function Admin(){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[projects,setProjects]=useState<Project[]>([]),[editing,setEditing]=useState<string|null>(null),[form,setForm]=useState(blank),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[uploading,setUploading]=useState(false);
 const allowed=isAllowedAdmin(user);
 const [googleReady,setGoogleReady]=useState<boolean|null>(null),[providerError,setProviderError]=useState(false);
 async function checkGoogle(){setGoogleReady(null);setProviderError(false);try{setGoogleReady(await googleSignInAvailable());}catch{setGoogleReady(false);setProviderError(true);}}
 useEffect(()=>{void checkGoogle();},[]);
 async function load(){if(!supabase)return;const {data,error}=await supabase.from('projects').select('*').order('created_at',{ascending:false}); if(error)setMessage(error.message);else setProjects(data??[]);}
 useEffect(()=>{
   if(!supabase){setLoading(false);return;}
   const client=supabase;
   let live=true;
   client.auth.getUser().then(({data})=>{if(live){setUser(data.user);setLoading(false);}}).catch(()=>{if(live)setLoading(false);});
   const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{setUser(session?.user??null);});
   return ()=>{live=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{if(allowed)void load();},[allowed]);
 async function login(){
   if(!supabase||!googleReady)return;setBusy(true);setMessage('');
   const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/admin',queryParams:{prompt:'select_account',login_hint:ADMIN_EMAIL}}});
   if(error){setMessage(error.message);setBusy(false);}
 }
 async function save(event:FormEvent){
   event.preventDefault();if(!supabase||!allowed)return;
   if(form.url&&!safeWebUrl(form.url)){setMessage('Usá un enlace http o https válido.');return;}
   setBusy(true);setMessage('');
   try {
    const payload={...form,title:form.title.trim(),description:form.description.trim(),url:safeWebUrl(form.url)};
    const {error}=editing ? await supabase.from('projects').update(payload).eq('id',editing) : await supabase.from('projects').insert(payload);
    if(error)throw error;
    setForm(blank);setEditing(null);setMessage('Proyecto guardado.');await load();
   }catch(error){setMessage(error instanceof Error?error.message:'No se pudo guardar el proyecto.');}finally{setBusy(false);}
 }
 async function remove(project:Project){
   if(!supabase||!allowed||!confirm(`¿Eliminar “${project.title}”? Esta acción es permanente.`))return;
   setBusy(true);const {error}=await supabase.from('projects').delete().eq('id',project.id);setBusy(false);
   if(error)setMessage(error.message);else {setMessage('Proyecto eliminado.');if(editing===project.id){setEditing(null);setForm(blank);}await load();}
 }
 async function upload(file?:File){
   if(!file||!supabase||!allowed)return;
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){setMessage('Elegí una imagen JPG, PNG o WebP de hasta 5 MB.');return;}
   setUploading(true);setMessage('');
   try {const ext=file.type.split('/')[1];const path=`${user!.id}/${crypto.randomUUID()}.${ext}`;
   const {error}=await supabase.storage.from('project-images').upload(path,file,{contentType:file.type,upsert:false});
   if(error)throw error;
   const {data}=supabase.storage.from('project-images').getPublicUrl(path);setForm(f=>({...f,image_url:data.publicUrl}));setMessage('Imagen subida. Guardá el proyecto para asociarla.');
   }catch(error){setMessage(error instanceof Error?error.message:'Error al subir la imagen.');}finally{setUploading(false);}
 }
 return <div className="admin-shell"><a className="back-link" href="/"><ArrowLeft size={16}/> Volver al laboratorio</a><div className="admin-heading"><div><span className="eyebrow">HC / CONTROL DE ACCESO</span><h1>Administración<span>.</span></h1></div><ShieldCheck size={36}/></div>
 {loading?<p role="status">Verificando sesión…</p>:!supabase?<section className="access-panel"><ShieldCheck/><h2>Conexión pendiente</h2><p>El panel está cerrado hasta conectar Supabase y habilitar Google. No existe un acceso de demostración.</p><p>Acceso exclusivo para la cuenta administradora.</p><p>La guía de configuración está incluida en el proyecto.</p></section>:!allowed?<section className="access-panel"><h2>Acceso privado</h2><p>Solo la cuenta administradora puede agregar, editar y publicar páginas web y proyectos.</p>{googleReady===false&&<div className="oauth-pending" role="status"><strong>{providerError?'No pudimos verificar la conexión':'Inicio de sesión pendiente de activación'}</strong><p>{providerError?'Volvé a comprobar para intentar la conexión otra vez.':'El acceso con Google estará disponible cuando se complete la conexión de la cuenta. El panel permanece protegido.'}</p><button className="button" onClick={()=>void checkGoogle()}>Volver a comprobar</button></div>}{user&&<p role="alert">La cuenta actual no tiene permisos.</p>}<button className="button primary" disabled={busy||googleReady!==true} onClick={()=>void login()}>{googleReady===null?'Comprobando acceso…':'Continuar con Google'} <ArrowLeft className="rotate-arrow" size={16}/></button>{user&&<button className="button" onClick={()=>void supabase!.auth.signOut()}>Cerrar sesión</button>}</section>:<>
 <div className="admin-toolbar"><p><span className="status-dot"/> Sesión de administrador autorizada</p><button className="button" onClick={()=>void supabase!.auth.signOut()}><LogOut size={16}/> Salir</button></div>
 <div className="admin-grid"><section className="editor"><h2>{editing?'Editar proyecto':'Nuevo proyecto'}</h2><form onSubmit={save}>
 <label>Nombre<input required maxLength={100} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
 <label>Descripción<textarea required maxLength={1000} rows={4} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
 <label>Categoría<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Sitio web','E-commerce','Aplicación web'].map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Enlace del proyecto<input type="url" placeholder="https://…" value={form.url} onChange={e=>setForm({...form,url:e.target.value})}/></label>
 <label>Tecnologías, separadas por comas<input maxLength={300} value={form.tags.join(',')} onChange={e=>setForm({...form,tags:e.target.value.split(',').map(t=>t.trim()).slice(0,10)})}/></label>
 <label className="upload-label"><Upload size={17}/> {uploading?'Subiendo imagen…':'Subir portada'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading||busy} onChange={e=>void upload(e.target.files?.[0])}/></label>
 {form.image_url&&<img className="editor-image" src={form.image_url} alt="Portada del proyecto"/>}
 <label className="checkbox"><input type="checkbox" checked={form.published} onChange={e=>setForm({...form,published:e.target.checked})}/> Publicar en el portafolio</label>
 <div className="form-actions"><button className="button primary" disabled={busy||uploading} type="submit"><Save size={16}/>{busy?'Guardando…':'Guardar proyecto'}</button>{editing&&<button type="button" className="button" onClick={()=>{setEditing(null);setForm(blank);}}>Cancelar</button>}</div>
 </form></section><section className="project-list"><h2>Mis proyectos <span className="muted">({projects.length})</span></h2>{!projects.length&&<p>Todavía no hay proyectos. Agregá el primero desde el formulario.</p>}{projects.map(project=><article key={project.id}><div><span className="eyebrow">{project.published?'PUBLICADO':'BORRADOR'}</span><h3>{project.title}</h3><p>{project.category}</p></div><div className="row-actions"><button className="icon-button" disabled={busy} aria-label={`Editar ${project.title}`} onClick={()=>{setEditing(project.id);setForm({title:project.title,description:project.description,category:project.category,url:project.url,image_url:project.image_url,tags:project.tags,published:project.published});}}><Pencil size={17}/></button><button disabled={busy} className="icon-button danger" aria-label={`Eliminar ${project.title}`} onClick={()=>void remove(project)}><Trash2 size={17}/></button></div></article>)}<button className="button" onClick={()=>{setEditing(null);setForm(blank);}}><Plus size={16}/> Nuevo proyecto</button></section></div></>}
 {message&&<p className="notice" role="status">{message}</p>}</div>;
}


