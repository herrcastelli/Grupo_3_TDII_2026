(() => {
  const key='paola-privacy-choice-v1', productKeys=['paola-prototipo-favoritos','paola-prototipo-seleccion'];
  const day=86400000;
  const erase=()=>{try{productKeys.forEach(k=>localStorage.removeItem(k))}catch{}};
  function choice(){try{const c=JSON.parse(localStorage.getItem(key)||'null');if(c?.v===1&&typeof c.remember==='boolean'&&Number.isFinite(c.expires)&&c.expires>Date.now())return c;localStorage.removeItem(key);erase()}catch{}return {remember:false}}
  if(!choice().remember)erase();
  window.paolaPrivacy={
    enabled:()=>choice().remember,
    load(k){if(!productKeys.includes(k)||!choice().remember)return null;try{const d=JSON.parse(localStorage.getItem(k)||'null');if(d?.v===1&&Number.isFinite(d.expires)&&d.expires>Date.now())return d.value;localStorage.removeItem(k)}catch{}return null},
    save(k,value){if(!productKeys.includes(k))return;if(!choice().remember){erase();return}try{localStorage.setItem(k,JSON.stringify({v:1,expires:Date.now()+30*day,value}))}catch{}},
    set(remember){try{localStorage.setItem(key,JSON.stringify({v:1,remember:Boolean(remember),expires:Date.now()+180*day}));if(!remember)erase();return true}catch{return false}},
    clear(){erase();return this.set(false)}
  };
})();
