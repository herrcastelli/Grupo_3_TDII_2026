// Boutique presentation and isolated administrator selection of existing carousel images.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  let slides = [], slideIndex = 0, paused = reduced.matches, timer, signature = '';
  const hero = document.querySelector('.hero-photo');
  const frame = hero.querySelector('.hero-frame');
  const heroImage = frame.querySelector('img');
  const label = hero.querySelector('.photo-label');
  const controls = hero.querySelector('.carousel-controls');
  function paintSlide() {
    if (!slides.length) return;
    slideIndex %= slides.length;
    const p = slides[slideIndex];
    heroImage.src = p.image; heroImage.alt = p.name;
    if (!reduced.matches && typeof heroImage.animate==='function') {
      heroImage.getAnimations().forEach(animation=>animation.cancel());
      heroImage.animate([{transform:'translateX(100%)',opacity:.7},{transform:'translateX(0)',opacity:1}],{duration:1000,easing:'cubic-bezier(.22,.61,.36,1)'});
    }
    label.hidden = true;
    frame.setAttribute('aria-label','Ver '+p.name);
    frame.onclick=()=>productModal(p.id);
    frame.style.position = 'relative';
    heroImage.removeAttribute('style');
    if (p.crop) {
      const [iw, x, y, width] = p.crop;
      Object.assign(heroImage.style, {position:'absolute',width:iw/width*100+'%',height:'auto',maxWidth:'none',left:-x/width*100+'%',top:-y/width*100+'%'});
    }
    controls.hidden = slides.length < 2;
    controls.innerHTML = '<button type="button" data-slide-step="-1" aria-label="Imagen anterior">‹</button>' + slides.map((p,i)=>`<button type="button" class="dot" data-slide-index="${i}" aria-label="Mostrar ${esc(p.name)}" aria-pressed="${i===slideIndex}"></button>`).join('') + '<button type="button" data-slide-step="1" aria-label="Imagen siguiente">›</button>';
    controls.querySelectorAll('[data-slide-step]').forEach(b=>b.onclick=()=>{slideIndex=(slideIndex+Number(b.dataset.slideStep)+slides.length)%slides.length;paintSlide()});
    controls.querySelectorAll('[data-slide-index]').forEach(b=>b.onclick=()=>{slideIndex=Number(b.dataset.slideIndex);paintSlide()});
  }
  function schedule() {
    clearInterval(timer);
    if (!paused && slides.length > 1) timer=setInterval(()=>{
      if (document.hidden || $('#store').hidden || $('#modal').open || hero.matches(':hover') || hero.contains(document.activeElement)) return;
      slideIndex=(slideIndex+1)%slides.length;paintSlide();
    },4000);
  }
  function tilt(element) {
    if (element.dataset.boutiqueTilt) return;
    element.dataset.boutiqueTilt='true';
    element.addEventListener('pointermove',e=>{
      if (reduced.matches || !pointer.matches) return;
      const r=element.getBoundingClientRect();
      element.style.transform=`perspective(900px) rotateX(${-(e.clientY-r.top-r.height/2)/r.height*2}deg) rotateY(${(e.clientX-r.left-r.width/2)/r.width*2}deg) translateY(-3px)`;
    });
    element.addEventListener('pointerleave',()=>element.style.transform='');
  }
  const categoryCopy={Perfumes:['Una fragancia para cada momento','Explorá perfumes y encontrá tu próximo aroma.'],Regalería:['Regalos para momentos especiales','Descubrí detalles para regalar.'],Decoración:['Detalles para tu hogar','Explorá objetos para darle tu estilo a cada espacio.']};
  function enhance() {
    renderSocialLinks();
    const copy=onlyFav?['Tus favoritos','Los productos que guardaste para volver a encontrarlos.']:categoryCopy[category]||['Descubrí la colección','Perfumes, regalos y detalles para tu hogar.'];
    $('#catalogTitle').textContent=copy[0];$('#catalogDescription').textContent=copy[1];
    document.querySelectorAll('header nav [data-cat]').forEach(b=>b.setAttribute('aria-pressed',category===b.dataset.cat));
    const familySelect=$('#familyFilter');
    if (familySelect) familySelect.closest('label').hidden=!!category&&category!=='Perfumes';
    $('#heroWA').href='https://wa.me/'+state.settings.phone+'?text='+encodeURIComponent('Hola Paola Aromas, me gustaría recibir asesoramiento para elegir una fragancia.');
    document.querySelectorAll('.product,.categories button').forEach(tilt);
    const chosen=(state.settings.heroProducts||[]).map(id=>state.products.find(p=>p.id===id&&p.image)).filter(Boolean);
    const next=chosen.length?chosen:state.products.filter(p=>p.image&&(p.categories||[]).includes('Perfumes')).slice(0,5);
    const nextSignature=JSON.stringify(next.map(p=>[p.id,p.image,p.name,p.crop]));
    if (next.length&&signature!==nextSignature) {signature=nextSignature;slides=next;slideIndex=0;paintSlide();schedule()}
  }
  const previousRender=renderStore;
  renderStore=function(){previousRender();enhance()};
  $('#explore').onclick=()=>{category='Perfumes';sub='';family='';onlyFav=false;renderStore();$('#catalog').scrollIntoView({behavior:reduced.matches?'auto':'smooth'})};
  const previousAdmin=renderAdmin;
  renderAdmin=function(){
    previousAdmin();
    if(tab!=='Configuración'||account?.role!=='Administrador')return;
    const panel=document.createElement('section');panel.className='panel';
    panel.innerHTML='<h2>Perfumes de portada</h2><p>Elegí entre cinco y doce productos con foto. El orden de los campos será el orden del carrusel. Se usan las fotografías existentes.</p><button type="button" id="editHeroProducts">Elegir imágenes de portada</button>';
    $('#adminContent').prepend(panel);$('#editHeroProducts').onclick=editHero;
    const socials=document.createElement('section');socials.className='panel';
    socials.innerHTML=`<h2>Redes sociales</h2><form id="socialForm">${field('Enlace de Instagram','instagram',state.settings.instagram??'https://www.instagram.com/paolaaroma1/','url')}${field('Enlace de Facebook','facebook',state.settings.facebook||'','url')}<p class="muted">Pegá la dirección completa de tu perfil o página. Dejá un campo vacío para ocultar esa red.</p><p id="socialError" class="notice" role="alert" hidden></p><button class="primary" type="submit">Guardar redes sociales</button></form>`;
    $('#adminContent').prepend(socials);
    $('#socialForm').onsubmit=async e=>{
      e.preventDefault();const button=e.target.querySelector('[type=submit]'),error=$('#socialError'),data=new FormData(e.target);button.disabled=true;error.hidden=true;
      try{const result=await api('/api/appearance','POST',{action:'social',version:sharedVersion,instagram:String(data.get('instagram')||''),facebook:String(data.get('facebook')||'')});state=result.state;state.favorites=favoritesLocal();sharedVersion=result.version;renderStore();renderAdmin();toast('Redes sociales guardadas')}
      catch(problem){error.hidden=false;error.textContent=problem.message;button.disabled=false}
    };
  };
  function renderSocialLinks(){
    const icons={Instagram:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>',Facebook:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1877F2"/><path d="M13.8 22v-8h2.7l.4-3.1h-3.1V9c0-.9.3-1.5 1.6-1.5h1.7V4.7c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2H7.6V14h2.8v8z" fill="white"/></svg>'};
    const entries=[['Instagram',state.settings.instagram??'https://www.instagram.com/paolaaroma1/'],['Facebook',state.settings.facebook||'']];
    document.querySelectorAll('.social-links').forEach(container=>{
      container.innerHTML=entries.filter(([name,value])=>{try{const u=new URL(value),domain=name==='Instagram'?'instagram.com':'facebook.com';return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&[domain,'www.'+domain,'m.'+domain].includes(u.hostname)}catch{return false}}).map(([name,value])=>`<a href="${esc(value)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir ${name} de Paola Aromas">${icons[name]}<span>${name}</span></a>`).join('');
      container.hidden=!container.childElementCount;
    });
  }
  function editHero(){
    if(account?.role!=='Administrador')return;
    const available=state.products.filter(p=>p.image);
    const selected=(state.settings.heroProducts?.length?state.settings.heroProducts:available.filter(p=>(p.categories||[]).includes('Perfumes')).slice(0,5).map(p=>p.id)).filter(id=>available.some(p=>p.id===id));
    while(selected.length<5)selected.push('');
    modal('<h2>Imágenes de portada</h2><p>Seleccioná al menos cinco productos distintos. Sus fotos no se reemplazan.</p><form id="heroForm"><div id="heroFields"></div><button type="button" id="addHeroSlot">Agregar otra imagen</button><p id="heroError" class="notice" role="alert" hidden></p><button type="submit" class="primary">Guardar portada</button></form>');
    function fields(){
      $('#heroFields').innerHTML=selected.map((id,i)=>`<label class="field">Imagen ${i+1}<select name="hero-${i}" required><option value="">Elegí un producto</option>${available.map(p=>`<option value="${esc(p.id)}" ${p.id===id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>${selected.length>5?`<button type="button" data-remove-hero="${i}">Quitar imagen ${i+1}</button>`:''}`).join('');
      $('#heroFields').querySelectorAll('select').forEach((select,i)=>select.onchange=()=>selected[i]=select.value);
      $('#heroFields').querySelectorAll('[data-remove-hero]').forEach(button=>button.onclick=()=>{selected.splice(Number(button.dataset.removeHero),1);fields()});
      $('#addHeroSlot').disabled=selected.length>=12;
    }
    fields();$('#addHeroSlot').onclick=()=>{selected.push('');fields()};
    $('#heroForm').onsubmit=async e=>{
      e.preventDefault();const button=e.target.querySelector('[type=submit]'),error=$('#heroError');
      if(selected.some(id=>!id)||new Set(selected).size!==selected.length){error.hidden=false;error.textContent='Elegí un producto distinto en cada posición.';return}
      button.disabled=true;button.textContent='Guardando…';error.hidden=true;
      try{
        const result=await api('/api/appearance','POST',{version:sharedVersion,heroProducts:selected});
        state=result.state;state.favorites=favoritesLocal();sharedVersion=result.version;
        $('#modal').close();renderStore();renderAdmin();toast('Portada guardada');
      }catch(problem){error.hidden=false;error.textContent=problem.message;button.disabled=false;button.textContent='Guardar portada'}
    };
  }
  // Clear perfume-specific selection before switching to another department.
  document.addEventListener('click',e=>{
    const control=e.target.closest?.('[data-cat],[data-filter]');
    if (!control) return;
    const next=control.dataset.cat||(control.dataset.filter in categoryCopy?control.dataset.filter:null);
    if (next&&next!==category){family='';sub='';onlyFav=false;}
  },true);
  let catalogTimer;
  document.addEventListener('click',e=>{
    if (!e.target.closest?.('[data-cat],[data-filter],#resetFilters')) return;
    const grid=$('#products');grid.classList.remove('boutique-enter');clearTimeout(catalogTimer);
    requestAnimationFrame(()=>{grid.classList.add('boutique-enter');catalogTimer=setTimeout(()=>grid.classList.remove('boutique-enter'),350)});
  });
  const previousAdd=addProductToCart;
  addProductToCart=function(id){const added=previousAdd(id);if(added){const count=$('#cartCount');count.classList.remove('cart-bump');void count.offsetWidth;count.classList.add('cart-bump')}return added};
  const previousModal=modal;
  modal=function(html){$('#modal').classList.remove('cart-drawer');previousModal(html)};
  const previousCart=showCart;
  showCart=function(){
    previousCart();$('#modal').classList.add('cart-drawer');
    const rows=[...$('#modalContent').querySelectorAll('p')].filter(p=>p.querySelector('[data-remove]'));
    rows.forEach(row=>{
      const p=state.products.find(p=>p.id===row.querySelector('[data-remove]').dataset.remove);
      if (!p) return;
      const line=document.createElement('div');line.className='cart-line';
      const picture=document.createElement('div');picture.innerHTML=photoMarkup(p,p.image);picture.querySelector('.detail-photo').style.cssText='width:75px;height:90px;overflow:hidden;position:relative';
      const content=document.createElement('div');row.replaceWith(line);content.append(row);
      const unit=document.createElement('small');unit.textContent='Precio por unidad: '+money(shopPrice(p));content.append(unit);line.append(picture,content);
    });
    const subtotal=[...$('#modalContent').querySelectorAll('p')].find(p=>p.textContent.startsWith('Productos:'));if(subtotal)subtotal.classList.add('cart-subtotal');
  };
  reduced.addEventListener('change',()=>{if(reduced.matches){paused=true;document.querySelectorAll('[data-boutique-tilt]').forEach(e=>e.style.transform='')}paintSlide();schedule()});
  enhance();
})();
