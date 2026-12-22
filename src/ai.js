function makeAI(game, wasm, weights, group) {
  const kind = group==='D'?1:group==='U'?2:0;
  const {memory,infer,inputPtr,weightPtr,outputPtr} = new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
  new Uint8Array(memory.buffer,weightPtr(),weights.length).set(weights);
  const x=new Float32Array(memory.buffer,inputPtr(),325);
  const y=new Float32Array(memory.buffer,outputPtr(),27);
  function predict(s) {
    game.encode(s,x);
    if(infer(kind)*4!==weights.length) throw Error('模型数据不完整');
    const result=Array.from(y);
    result[26]=Math.tanh(result[26]);
    return result;
  }
  function expand(s) {
    if(s.terminal) return {v:(s.score>0)===(s.color===1)?1:-1};
    const pred=predict(s), actions=Array.from(s.moves.keys());
    const max=Math.max(...actions.map(a=>pred[a]));
    const p=actions.map(a=>Math.exp(pred[a]-max)), sum=p.reduce((a,b)=>a+b);
    if(!Number.isFinite(sum+pred[26])) throw Error('模型推理失败');
    const edges=actions.map((a,i)=>({a,p:p[i]/sum,n:0,w:0,child:null}));
    return {s,edges,n:0,v:pred[26]};
  }
  function visit(node) {
    if(!node.edges) return node.v;
    let best=-Infinity, choice;
    const scale=1.2*Math.sqrt(1+node.n);
    for(const e of node.edges) {
      const score=(e.n?e.w/e.n:0)+scale*e.p/(1+e.n);
      if(score>best) { best=score; choice=e; }
    }
    let v;
    if(choice.child) v=-visit(choice.child);
    else { choice.child=expand(node.s.play(choice.a)); v=-choice.child.v; }
    choice.n++; choice.w+=v; node.n++;
    return v;
  }
  function search(s, progress, preview=false, trace) {
    if(s.terminal) throw Error('对局已经结束');
    const root=expand(s);
    for(let i=1; i<=128; i++) {
      visit(root);
      if(trace) trace(i,root);
      if(progress && i%16===0) progress(i);
    }
    const counts=Array(26).fill(0);
    for(const e of root.edges) counts[e.a]=e.n;
    const action=counts.indexOf(Math.max(...counts));
    if(!preview) return {action,counts};
    // Match the actual move's tie-break. Use policy priors for unvisited points.
    const points=root.edges.filter(e=>e.a!==game.PASS)
      .sort((a,b)=>b.n-a.n || (a.n===0 ? b.p-a.p : 0) || a.a-b.a)
      .slice(0,3).map(e=>e.a);
    return {action,counts,points};
  }
  return {predict,search};
}

function runWorker() {
  let ai;
  const game=makeGame();
  self.onmessage=({data})=>{
    try {
      if(data.weights) {
        const decode=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0));
        const simd=decode(data.simd);
        ai=makeAI(game,WebAssembly.validate(simd)?simd:decode(data.scalar),decode(data.weights),data.group);
      }
      if(data.moves) {
        const {action,points}=ai.search(game.replay(data.moves), progress=>postMessage({progress}), data.preview);
        postMessage({action,points});
      }
    } catch(err) { postMessage({error:err.message}); }
  };
}
