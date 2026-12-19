import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/lib/demo-data.mjs';
test('dashboard periods and channels form consistent partitions',()=>{
 const week=summarize('Semana','Todos'),month=summarize('Mes','Todos');
 assert.equal(week.orders,7);assert.equal(month.orders,21);
 for(const period of ['Semana','Mes']){const all=summarize(period,'Todos');const channels=['Tienda','Web','Campaña'].map(channel=>summarize(period,channel));assert.equal(channels.reduce((n,c)=>n+c.orders,0),all.orders);assert.equal(channels.reduce((n,c)=>n+c.revenue,0),all.revenue);assert.equal(all.bars.reduce((a,b)=>a+b,0),all.revenue);assert.equal(all.average,Math.round(all.revenue/all.orders));}
});
test('an empty dashboard filter never produces an invalid average or chart',()=>{const result=summarize('Semana','No existente');assert.equal(result.orders,0);assert.equal(result.average,0);assert.equal(result.revenue,0);assert.deepEqual(result.bars,[0,0,0,0,0,0,0]);});
