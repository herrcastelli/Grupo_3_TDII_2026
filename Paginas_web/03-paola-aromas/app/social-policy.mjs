export function socialUrl(value,platform){
  if(typeof value!=='string'||value.length>1000)throw Error('Enlace de '+platform+' inválido');
  if(!value.trim())return '';
  let url;try{url=new URL(value.trim())}catch{throw Error('Usá un enlace completo de '+platform+' que empiece con https://')}
  const domain=platform==='Instagram'?'instagram.com':'facebook.com';
  if(url.protocol!=='https:'||url.username||url.password||url.port||![domain,'www.'+domain,'m.'+domain].includes(url.hostname))throw Error('El enlace debe pertenecer a '+domain+' y usar https://');
  return url.href;
}
