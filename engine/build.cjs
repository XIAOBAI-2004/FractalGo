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
const code=['game','ai','draw','ranking','league','app'].map(f=>src(f+'.js')).join('\n');
new Function(code);
const html=src('index.html').replace('/* STYLE */',()=>src('style.css')).replace('/* CODE */',()=>code).replace('/* ASSETS */',()=>JSON.stringify(assets));
fs.writeFileSync(htmlPath,html);
const js=[src('game.js'),src('ranking.js'),fs.readFileSync('server/worker.js','utf8')].join('\n');
const worker=process.env.WORKER_OUT||'dist/server/index.js';
fs.mkdirSync(path.dirname(worker),{recursive:true});
fs.writeFileSync(worker,js);
console.log('Built HTML',Buffer.byteLength(html),'Worker',Buffer.byteLength(js));
