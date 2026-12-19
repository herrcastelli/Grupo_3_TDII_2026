// Converts an existing full shop backup to SQL for an EMPTY destination database.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Uso: node scripts/backup-to-d1.mjs copia-completa.json migration-private/restore.sql');
const backup=JSON.parse(fs.readFileSync(input,'utf8'));
if(backup.format!=='paola-aromas-backup-v1'||!backup.state||!Number.isInteger(backup.version)||backup.version<1)throw Error('Se requiere la copia completa de Paola Aromas, con estado y versión válidos');
for(const key of ['orders','customers','preferences','cashClosures','visits','clicks'])if(!Array.isArray(backup[key]))throw Error('Copia incompleta: falta '+key);
const sqlValue=v=>{if(v===null||v===undefined)return 'NULL';if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Número inválido');return String(v);}if(typeof v!=='string'||v.includes('\0'))throw Error('Valor SQL inválido');return "'"+v.replaceAll("'","''")+"'";};
const insert=(table,columns,rows)=>rows.map(row=>`INSERT INTO ${table} (${columns.join(',')}) VALUES (${columns.map(c=>sqlValue(row[c])).join(',')});`);
const migrations=fs.readdirSync(path.join(root,'drizzle')).filter(p=>/^\d+.*\.sql$/.test(p)).sort();
const sql=migrations.map(p=>fs.readFileSync(path.join(root,'drizzle',p),'utf8'));
sql.push(...insert('shop_state',['id','body','version'],[{id:'shop',body:JSON.stringify(backup.state),version:backup.version}]));
const orders=backup.orders.map(row=>{const o=JSON.parse(row.body);if(row.id!==o.id||!o.createdAt||!Number.isInteger(row.version))throw Error('Pedido inválido');return {...row,customer_id:o.customerId||null,created_at:o.createdAt,mutation_id:null};});
for(const [table,columns,rows]of [
  ['shop_orders',['id','customer_id','body','version','mutation_id','created_at'],orders],
  ['customer_accounts',['id','email','name','created_at'],backup.customers],
  ['customer_preferences',['id','body'],backup.preferences],
  ['cash_closures',['id','day','body','created_at'],backup.cashClosures],
  ['analytics_sessions',['id','visitor_hash','started_at','last_seen','day'],backup.visits],
  ['analytics_clicks',['id','session_id','product','day','count','last_click'],backup.clicks]
])sql.push(...insert(table,columns,rows));
// CREATE TABLE and plain INSERT deliberately fail on a used database; never replace data.
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,sql.join('\n')+'\n',{flag:'wx'});
console.log(`SQL creado para base VACÍA. Pedidos: ${orders.length}; clientes: ${backup.customers.length}. Guardá este archivo privado.`);
