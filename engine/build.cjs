// The published index.html already contains all four models and both WASM kernels.
// OUT optionally selects another directory containing exported model files.
const fs=require('node:fs'),path=require('node:path');
const src=f=>fs.readFileSync('src/'+f,'utf8');
const out=process.env.OUT||'.';
const htmlPath=path.join(out,'index.html');
let assets;
if(fs.existsSync(path.join(out,'A.bin'))) {
  assets={};
  for(const id of ['A','B','D','U','simd','scalar']) {
    assets[id]=fs.readFileSync(path.join(out,id+(id.length===1?'.bin':'.wasm'))).toString('base64');
  }
} else {
  const bundle=fs.existsSync(htmlPath)?htmlPath:'dist/index.html';
  assets=JSON.parse(fs.readFileSync(bundle,'utf8').split('<script id="assets" type="application/json">')[1].split('</script>')[0]);
}
// Record the same position with the bundled networks. Browsing the figures
// requires neither a second worker nor an inference request.
const {makeAI,game}=new Function(src('game.js')+'\n'+src('ai.js')+'\nreturn {makeAI,game:makeGame()}')();
const decode=k=>Buffer.from(assets[k],'base64');
const wasm=WebAssembly.validate(decode('simd'))?decode('simd'):decode('scalar');
const moves=[6,7,11,8,18,16,13,17,2,21,12];
const state=game.replay(moves),runs={};
for(const id of 'ABDU') {
  const weights=decode(id),ai=makeAI(game,wasm,weights,id);
  const sample=runs[id]={params:weights.length/4,prior:Array(26).fill(0),steps:{}};
  ai.search(state,null,false,(n,root)=>{
    if(n===1) {
      sample.value=root.v;
      for(const e of root.edges)sample.prior[e.a]=e.p;
    }
    if([1,8,32,64,128].includes(n)) {
      const counts=sample.steps[n]=Array(26).fill(0);
      for(const e of root.edges)counts[e.a]=e.n;
    }
  });
}
const code='const modelDemo='+JSON.stringify({moves,runs})+';\n'+
  ['game','ai','draw','ranking','league','guide','app'].map(f=>src(f+'.js')).join('\n');
new Function(code);
const html=src('index.html').replace('/* STYLE */',()=>src('style.css')).replace('/* CODE */',()=>code).replace('/* ASSETS */',()=>JSON.stringify(assets));
fs.writeFileSync(htmlPath,html);
const js=[src('game.js'),src('ranking.js'),fs.readFileSync('server/worker.js','utf8')].join('\n');
const worker=process.env.WORKER_OUT||'dist/server/index.js';
fs.mkdirSync(path.dirname(worker),{recursive:true});
fs.writeFileSync(worker,js);
console.log('Built HTML',Buffer.byteLength(html),'Worker',Buffer.byteLength(js));
