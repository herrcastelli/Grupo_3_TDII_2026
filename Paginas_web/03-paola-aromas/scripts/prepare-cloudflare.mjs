// Offline preparation only: never creates resources, publishes or changes DNS.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const dry=process.argv.includes('--dry-run');
const profilePath=path.join(root,'.cloudflare-account.json');
const example={account_id:'YOUR_ACCOUNT_ID',database_id:'YOUR_D1_DATABASE_ID',database_name:'paola-aromas-db',bucket_name:'paola-aromas-files',worker_name:'paola-aromas'};
const profile=fs.existsSync(profilePath)?JSON.parse(fs.readFileSync(profilePath,'utf8')):example;
if(!dry&&(!/^[a-f0-9]{32}$/.test(profile.account_id)||! /^[a-f0-9-]{36}$/.test(profile.database_id)||/^0+-0+-0+-0+-0+$/.test(profile.database_id)))throw Error('Completá .cloudflare-account.json con los recursos reales de tu cuenta antes de preparar producción.');
if(!/^[a-z0-9-]{3,63}$/.test(profile.bucket_name)||! /^[a-z0-9-]{1,63}$/.test(profile.worker_name)||! /^[a-z0-9-]{1,63}$/.test(profile.database_name))throw Error('Nombres de recursos inválidos');
const built=JSON.parse(fs.readFileSync(path.join(root,'dist/server/wrangler.json'),'utf8'));
const out=path.join(root,'deployment/cloudflare');fs.mkdirSync(out,{recursive:true});
const config={name:profile.worker_name,main:'../../dist/server/index.js',compatibility_date:built.compatibility_date,compatibility_flags:built.compatibility_flags,no_bundle:true,rules:built.rules,assets:{directory:'../../dist/client'},workers_dev:true,preview_urls:false,observability:{enabled:true},d1_databases:[{binding:'DB',database_name:profile.database_name,database_id:dry?'00000000-0000-4000-8000-000000000000':profile.database_id}],r2_buckets:[{binding:'BUCKET',bucket_name:profile.bucket_name}],vars:{GOOGLE_CLIENT_ID:'82316027401-ma7ipas6nudob57bg5j71p7nv0dea2gl.apps.googleusercontent.com'}};
if(!dry)config.account_id=profile.account_id;
fs.writeFileSync(path.join(out,'wrangler.json'),JSON.stringify(config,null,2)+'\n');
fs.writeFileSync(path.join(root,'.cloudflare-account.json.example'),JSON.stringify(example,null,2)+'\n');
console.log(dry?'Configuración solo para dry-run creada. NO usarla para publicar.':'Configuración propia creada; no se ejecutó despliegue.');
