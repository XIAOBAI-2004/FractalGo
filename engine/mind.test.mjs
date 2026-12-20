import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const bundle=readFileSync(join(process.env.OUT||'.','index.html'),'utf8');
const assets=JSON.parse(bundle.split('<script id="assets" type="application/json">')[1].split('</script>')[0]);
const load=key=>Buffer.from(assets[key],'base64');
const src=['game','ai'].map(f=>readFileSync('src/'+f+'.js','utf8')).join('\n');
const {game,makeAI}=new Function(src+'\nreturn {game:makeGame(),makeAI}')();
const wasm=load(WebAssembly.validate(load('simd'))?'simd':'scalar');

for(const [group,moves] of Object.entries({A:[17,12],B:[12],D:[2,1,6,5,0],U:[12,6]})){
  test(group+' forecast matches the real reply without changing the board',()=>{
    const ai=makeAI(game,wasm,load(group),group);
    const before=game.replay(moves.slice(0,-1)),board=before.board.slice();
    const after=before.play(moves.at(-1));
    const {points,counts,action}=ai.search(after,null,true);
    assert.deepEqual(before.board,board);
    assert.deepEqual(ai.search(game.replay(moves)),{action,counts});
    assert.equal(points.length,Math.min(3,after.moves.size-1));
    assert.equal(new Set(points).size,points.length);
    for(const point of points) assert.ok(after.moves.has(point)&&point!==game.PASS);
    if(group==='D') {
      assert.deepEqual(after.captured,[1]);
      assert.ok(!points.includes(1),'no immediate ko recapture');
    }
    if(action!==game.PASS) assert.equal(points[0],action);
    const visits=counts.slice(0,game.PASS).sort((a,b)=>b-a);
    assert.deepEqual(points.map(p=>counts[p]),visits.slice(0,points.length));
  });
}

test('a forced pass has no markers, and two legal points have only two',()=>{
  const ai=makeAI(game,wasm,load('D'),'D');
  const forced=game.replay([12,17,6,16,10,20,13,22,18,1,8,23,19,24,11,3,4,7,9,21,2,0,3]);
  const pass=ai.search(forced,null,true);
  assert.equal(pass.action,game.PASS);
  assert.deepEqual(pass.points,[]);
  const last=game.replay([7,17,5,1,12,21,2,11,9,15,23,16,19,18,24,22,10,20,0,4,6,8,3]);
  assert.deepEqual(ai.search(last,null,true).points.sort((a,b)=>a-b),[13,14]);
});
