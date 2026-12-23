const paths={
 diagram:'<rect x="8" y="3" width="8" height="6" rx="1.3"/><path d="M12 9v4m-7 3v-3h14v3"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
 history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/>',
 refresh:'<path d="M20 10a8 8 0 0 0-14-3l-2 3m0-5v5h5m-5 4a8 8 0 0 0 14 3l2-3m0 5v-5h-5"/>',
 book:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>',
 trophy:'<path d="M6 4h12v5a6 6 0 1 1-12 0V4zM6 6H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 2v5m-5 1h10"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 muted:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m-5 0 5-5"/>',
 grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18m6-18v18"/>',
 play:'<path d="M6 4.8a1.2 1.2 0 0 1 1.8-1.04L20 11a1.2 1.2 0 0 1 0 2L7.8 20.24A1.2 1.2 0 0 1 6 19.2Z" fill="currentColor"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 tick:'<circle fill="currentColor" stroke="none" cx="12" cy="12" r="11"/><path d="m7 12 3.5 3.5L17 9" stroke="var(--on-accent)" stroke-width="2.4"/>',
 save:'<path d="M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5M12 3v12m-5-5 5 5 5-5"/>'
};
function icon(k,size=18,cls=''){
 return '<svg class="'+cls+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">'+paths[k]+'</svg>';
}
const groups={
  A:['自博弈 CNN','#edc07c','普通卷积网络，只与训练中的当前版本对弈。'],
  B:['对手池 CNN','#e99d97','与 A 使用相同的卷积网络，训练时还会与过去保存的版本对弈。'],
  D:['FractalGo','#ffb468','同一套残差模块分别观察 5 × 5 全盘和每个交叉点周围的 3 × 3 窗口。两路各迭代三次，再合并判断。'],
  U:['独立残差块','#ed9063','只观察全盘，依次通过三个各自拥有独立参数的残差块。']
};
function figure(id) {
  const color=groups[id][1];
  let lines='';
  const path=(d,opacity=1,fill='none',width=.9)=>{lines+='<path d="'+d+'" opacity="'+opacity+'" fill="'+fill+'" stroke-width="'+width+'"/>';};
  if(id==='A') {
    for(const y of [55,42,29]) {
      path('M12 '+y+'l34 -16 34 16 -34 17Z',.95,'#46331d',1.25);
      for(let k=1;k<6;k++){
        let dx=34*k/6, dy=17*k/6;
        path('M'+(12+dx)+' '+(y+dy)+'l34 -16M'+(80-dx)+' '+(y+dy)+'l-34 -16',.6);
      }
    }
  } else if(id==='B') {
    const point=(a,b)=>{
      const r=23+10*Math.cos(b), x=r*Math.cos(a), y=r*Math.sin(a)*.65-10*Math.sin(b)*.76;
      return (46+x*.86+y*.5).toFixed(2)+' '+(46-x*.5+y*.86).toFixed(2);
    };
    for(let i=0;i<30;i++){
      const a=Math.PI*2*(i/30-.25);
      path('M'+Array.from({length:20},(_,j)=>point(a,j*Math.PI/10)).join(' L')+'Z',.78,'#422526',1.1);
    }
  } else if(id==='D') {
    function triangle(x,y,size,n) {
      const h=size*Math.sqrt(3)/2;
      path('M'+x+' '+y+'l'+size/2+' '+h+'h-'+size+'Z',n===0?.74:.96,n===0?'#884819':'none',n===0?.85:1.1);
      if(n){triangle(x,y,size/2,n-1);triangle(x-size/4,y+h/2,size/2,n-1);triangle(x+size/4,y+h/2,size/2,n-1);}
    }
    triangle(46,15,68,3);
  } else {
    for(let n=0;n<15;n++){
      const x=10+n*1.8, y=30+n*1.65;
      path('M'+x+' '+y+'c14 34 28 -41 48 -8v24c-14 -34 -31 40 -48 7Z',.89,'#46291f',.93);
    }
  }
  return '<svg viewBox="0 0 92 92" class="wire" aria-hidden="true" fill="none" stroke-linejoin="round" stroke="'+color+'">'+lines+'</svg>';
}
const label=i=>i===25?'停手':'ABCDE'[i%5]+(1+Math.floor(i/5));
const stone=(color,extra='')=>'<span aria-hidden="true" class="stone '+(color===1?'black':'white')+' '+extra+'"></span>';
function gridView(grid,onPoint) {
  let svg='<svg viewBox="0 0 400 400" aria-hidden="true"><path stroke="var(--rule)" stroke-width="1.25" fill="none" d="';
  for(let i=0;i<=400;i+=100) svg+='M0 '+i+'h400M'+i+' 0v400';
  svg+='"/>';
  for(const [x,y] of [[1,1],[3,1],[2,2],[1,3],[3,3]]) svg+='<circle cx="'+x*100+'" cy="'+y*100+'" r="4.3" fill="var(--board-ink)"/>';
  grid.innerHTML=svg+'</svg>';
  for(let i=0;i<5;i++) for(const top of [true,false]) {
    const v=document.createElement('span');
    v.className='coord';v.ariaHidden='true';
    v.style.left=(top?i*25:-13.4)+'%';v.style.top=(top?-13.4:i*25)+'%';
    v.textContent=top?'ABCDE'[i]:i+1;
    grid.append(v);
  }
  const pts=Array.from({length:25},(_,i)=>{
    const el=document.createElement('button');
    el.className='point'; el.style.left=i%5*25+'%';el.style.top=Math.floor(i/5)*25+'%';
    el.onclick=()=>onPoint(i);
    grid.append(el);return el;
  });
  return (state,canPlay,animate=false,trial=null)=>{
    pts.forEach((el,i)=>{
      const v=state.board[i], open=canPlay&&state.moves.has(i);
      const rank=trial?.points?.indexOf(i)??-1, last=state.last===i;
      el.classList.toggle('open',!!open);
      el.tabIndex=open?0:-1;
      const hint=rank>=0?'，模型候选第 '+(rank+1)+' 位':last?(trial?'，试下':'，上一手'):'';
      el.setAttribute('aria-label',label(i)+' '+(['空位','黑子','白子'][v])+hint);
      const extra=last?(trial?'trialStone':'latest '+(animate?'just':'')):'';
      el.innerHTML=v?stone(v,extra):open?stone(state.color,'ghost'):'';
      if(rank>=0) el.innerHTML='<span aria-hidden="true" class="forecast pos'+rank+'">'+(rank+1)+'</span>';
    });
  };
}
