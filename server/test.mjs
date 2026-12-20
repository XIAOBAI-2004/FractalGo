import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {createDB} from './dev.mjs';
const site='https://xiaobai-2004.github.io';
const db=createDB();
const owner='a'.repeat(32);
let next=0;
async function call(path,body,status=200,origin=site){
  const req=new Request('https://leader.test/api/'+path,{method:body?'POST':'GET',headers:{Origin:origin},body:body&&JSON.stringify(body)});
  const result=await worker.fetch(req,{DB:db});
  const data=await result.json();
  assert.equal(result.status,status,JSON.stringify(data));
  assert.equal(result.headers.get('access-control-allow-origin'),site);
  return data;
}
const id=()=>String(++next).padStart(32,'0');
async function register(name,group='D',side=2){
  const row={name,owner,id:id(),group,side};
  await call('start',row);
  return row;
}
async function play(name,group='D',side=2,resign=false){
  const row=await register(name,group,side);
  const finish={owner,id:row.id,seq:resign?[12]:[12,11,25,25],resign,win:side!==2};
  await call('finish',finish);
  return finish;
}
test('Validation, duplicate protection, score recomputation and four independent leaderboards',async()=>{
  await call('board?model=C',null,400);
  await call('board?model=D',null,403,'https://example.org');
  for(const name of ['', '  ','<script>', '1234567891234']){
    await call('start',{owner,id:id(),group:'A',side:1,name},400);
  }
  const a=await register('小棋');
  await call('start',{...a,id:id(),owner:'b'.repeat(32)},409);
  await call('finish',{...a,seq:[1,1,25,25],resign:false},400);
  await call('finish',{...a,seq:[12],resign:false},400);
  await call('finish',{...a,seq:[25,25],resign:true},400);
  await call('finish',{...a,seq:[25,25],resign:false,owner:'b'.repeat(32)},404);
  const result=await play('阿夏');
  await call('finish',result);
  await call('finish',{...result,seq:[],resign:true},409);
  await play('阿夏','D',1);
  await play('星星');
  await play('小棋');
  await play('小棋','D',2,true);
  await play('秋秋');
  await play('秋秋');
  await play('秋秋','D',1);
  const rows=(await call('board?model=D')).rows;
  assert.deepEqual(rows.map(r=>[r.rank,r.wins,r.losses]),[[1,2,1],[2,1,0],[3,1,1],[3,1,1]]);
  for(const g of 'ABU'){
    assert.deepEqual((await call('board?model='+g)).rows,[]);
    await play('阿夏',g,1);
    assert.deepEqual((await call('board?model='+g)).rows,[{name:'阿夏',wins:0,total:1,losses:1,rank:1}]);
  }
  assert.deepEqual((await call('board?model=D')).rows,rows);
  db.close();
});
