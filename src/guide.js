// Draw the same vector artwork for the dialog and the standalone SVG export.
const modelInfo={
  A:{name:'自博弈 CNN',title:'三层卷积网络',color:'#8b5c14',wash:'#fbefce',
     lead:'A 在每一局里同时扮演黑白双方。两边都使用当前网络，训练中的对手始终跟着自己更新。',
     logic:'每层都用 3×3 卷积汇集相邻信息。棋盘始终保持 5×5，通道从 13 增至 64、128、256。越深的层能把更远处的棋子联系起来。',
     compare:'把 A 切到 B，图里的卷积层保持不变。变化的是训练时遇到的对手，因此两套权重会学出不同的落子偏好。'},
  B:{name:'对手池 CNN',title:'三层卷积网络',color:'#954052',wash:'#fce8e8',
     lead:'B 保留 A 的网络结构，训练时抽取不同阶段的自己作为对手，让旧版本的棋风也参与训练。',
     logic:'同样的三层 3×3 卷积把 13 个输入平面转换成 256 个特征平面。训练时若遇到历史版本，只用当前学习者一方的着法更新参数。',
     compare:'历史模型仅用于训练。你挑战 B 时，浏览器只运行 B 的第 1,500 局快照。A、B 的参数量相同，学到的参数值各不相同。'},
  D:{name:'FractalGo',title:'双尺度共享残差网络',color:'#a54511',wash:'#ffead8',
     lead:'D 用同一套权重看整盘和每个落点周围的九格，再把两种视野在对应位置取平均。',
     logic:'以每个交叉点为中心切出 3×3 的窗口，棋盘外补零。25 个窗口各取中心位置的 64 个特征，按原坐标拼回 5×5，再与全盘特征逐点平均。',
     compare:'两路共用编码器和同一个残差块，各自迭代三次。重复使用参数能减少参数量，局部窗口仍需计算。与 U 对比时，观察范围和参数共享方式都变了。'},
  U:{name:'独立残差块',title:'单尺度残差网络',color:'#894537',wash:'#f6e7df',
     lead:'U 只处理整张棋盘。三个残差块形状相同，各自学习一套权重，逐层修正上一层的特征。',
     logic:'先用 3×3 卷积把 13 个通道扩展为 64 个。每个残差块基于输入算出修正量，再把原输入加回来。最后用 1×1 卷积投影到 256 个通道。',
     compare:'三个块从相同的初始值出发，训练时独立更新。与 D 相比，U 不提取局部窗口，也不在三次迭代之间共享残差块。'}
};

function paperFigure(id,flow,n,compact,game){
  const m=modelInfo[id],sample=modelDemo.runs[id],s=game.replay(modelDemo.moves);
  const w=compact?380:1080,h=compact?506:356;
  const ink='#30251e',muted='#695646',rule='#e1d6c7',edge='#735d4a',paper='#fffcf6';
  const copper='#a54511',apricot='#ffe5c9',umber='#864124',parchment='#fce9d5',wine='#923c54',blush='#fce8eb';
  const accent=m.color;
  const shape=(d,stroke=edge,width=1.5,dash='',end=false)=>
    '<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"'+
    (dash?' stroke-dasharray="'+dash+'"':'')+(end?' marker-end="url(#arr)"':'')+'/>';
  let art='';
  function path(...args){art+=shape(...args);}
  function arrow(d){path(d,edge,1.6,'',true);}
  function line(x,y,X,Y){arrow('M'+x+' '+y+'L'+X+' '+Y);}
  function rect(x,y,a,b,fill,stroke='none',r=6,sw=1){art+='<rect x="'+x+'" y="'+y+'" width="'+a+'" height="'+b+'" rx="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';}
  function dot(x,y,r,fill,stroke='none',sw=1){art+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';}
  function text(x,y,value,size=15,color=ink,bold=500,align='middle',font=''){
    art+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="'+bold+'" text-anchor="'+align+'"'+(font?' font-family="'+font+'"':'')+'>'+value+'</text>';
  }
  const math=(x,y,t,size=16,color=ink)=>text(x,y,t,size,color,500,'middle','Georgia,Times New Roman,serif');
  function parameter(x,y,k){
    math(x-4,y,'θ',19,accent);
    text(x+6,y+4,k,12,accent);
  }
  function block(x,y,a,b,t,sub,fill=m.wash,col=accent){
    rect(x-a/2,y-b/2,a,b,fill,col,6,1.2);
    text(x,y+(sub?-3:5),t,compact?13.5:15,col,650);
    if(sub)text(x,y+(compact?13:16),sub,compact?12:13.5,ink);
  }
  function board(x,y,size,move=-1,crop=false,axes=false){
    const step=size/5,l=x-2*step,t=y-2*step;
    rect(x-size/2,y-size/2,size,size,'#f5e3c7','#cdb394',5);
    if(crop)rect(l+step/2,t+step/2,step*3,step*3,'#ffc892',copper,2,1.4);
    for(let i=0;i<5;i++){
      path('M'+l+' '+(t+i*step)+'h'+4*step+'M'+(l+i*step)+' '+t+'v'+4*step,'#92714e',.85);
      if(axes){
        text(l+i*step,t-step*.67,'ABCDE'[i],12,muted,550);
        text(l-step*.81,t+i*step+4,i+1,12,muted,550);
      }
    }
    s.board.forEach((v,i)=>{
      const a=l+i%5*step,b=t+Math.floor(i/5)*step;
      if(v)dot(a,b,step*.378,v===1?ink:'#fff',ink,Math.max(.9,step/18));
      if(i===move){
        dot(a,b,step*.49,apricot,copper,2);
        dot(a,b,step*.25,copper);
      }
    });
  }
  function stack(x,y,size,layers,col=accent,wash=m.wash){
    const d=5,k=(layers-1)*d/2;
    for(let i=layers-1;i>=0;i--){
      const X=x-size/2-k+i*d,Y=y-size/2+k-i*d;
      rect(X,Y,size,size,wash,col,2,1.15);
      if(!i)for(let j=1;j<5;j++)path('M'+(X+j*size/5)+' '+Y+'v'+size+'M'+X+' '+(Y+j*size/5)+'h'+size,col,.56);
    }
  }
  function residual(x,y,a,i){
    const x0=x-a/2,x1=x+a/2;
    block(x,y,a,52,'残差块 '+i,'64 → 64');
    path('M'+(x0-10)+' '+y+'v-47H'+(x1+13)+'v38',edge,1.4,'',true);
    dot(x0-10,y,2.4,edge);dot(x1+13,y,8,paper,edge,1.35);
    path('M'+x1+' '+y+'h5M'+(x1+9)+' '+y+'h8M'+(x1+13)+' '+(y-4)+'v8');
  }
  function heads(){
    path('M824 171H851V115M851 171V227');dot(851,171,2.5,edge);
    for(const [y,name,sub,detail,col,wash] of [
      [115,'策略头  ·  Policy','1×1 卷积 → 8 通道','200 → 26 个动作',umber,parchment],
      [227,'价值头  ·  Value','1×1 卷积 → 2 通道','50 → 64 → 1 · tanh',wine,blush]]){
      line(851,y,880,y);
      rect(882,y-42,174,84,wash,col,7,1.1);
      text(969,y-16,name,16,col,700);
      text(969,y+5,sub,14);
      text(969,y+25,detail,14);
    }
  }
  function trainBand(){
    const segments=id==='A'?[['当前版本',100,accent]]:[['当前',50,'#995027'],['最近',20,'#d99a37'],['最佳',20,'#aa4e63'],['早期',10,'#6f5345']];
    if(compact){
      text(15,469,'对手抽样',13,muted,650,'start');
      let l=88;
      for(const [name,p,c] of segments){rect(l,459,p*2.76,10,c,'none',1);l+=2.76*p;}
      text(190,491,segments.map(([t,p])=>t+' '+p+'%').join('   ·   '),12.4,ink,500);
    }else{
      path('M24 289H1056',rule,1);
      text(29,326,'对手抽样',15,muted,650,'start');
      let l=122,q=584;
      for(const [name,p,c] of segments){
        rect(l,314,p*4.28,12,c,'none',1);l+=p*4.28;
        dot(q,320,4.5,c);text(q+12,325,name+' '+p+'%',14.5,ink,550,'start');q+=121;
      }
    }
  }
  function architecture(){
    board(73,171,79,-1,id==='D');
    text(73,103,'棋盘编码',16,ink,650);
    math(73,240,'13 × 5 × 5',16,muted);
    stack(790,171,43,4);
    text(790,112,'特征图',15,ink,650);
    math(790,238,'256 × 5 × 5',15,muted);
    heads();
    if(id==='A'||id==='B'){
      let last=114;
      [64,128,256].forEach((c,i)=>{
        const x=231+i*188;
        line(last,171,x-50-i*4,171);
        stack(x,171,62,3+i*2);
        text(x,102,'卷积 '+(i+1),16,ink,650);
        text(x,248,c+' 通道',16,accent,650);
        text(x,269,'3×3   +   ReLU',14,muted);
        last=x+43+i*5;
      });
      line(last,171,754,171);
    }else if(id==='U'){
      line(114,171,151,171);block(193,171,80,54,'编码','13 → 64');
      let last=233;
      for(const [i,x] of [313,446,579].entries()){
        line(last,171,x-43,171);residual(x,171,82,i+1);
        parameter(x,105,i+1);
        last=x+62;
      }
      line(last,171,660,171);block(696,171,68,54,'投影','1×1');line(730,171,755,171);
      text(446,248,'三个残差块分别学习参数，每次相加后用 ReLU 激活',15,muted);
    }else{
      path('M114 171H135V114M135 171V228');dot(135,171,2.5,edge);
      for(const [y,local] of [[114,false],[228,true]]){
        line(135,y,160,y);
        if(local) {
          for(let d=2;d>=0;d--){
            const X=165+5*d,Y=y-14-5*d;
            rect(X,Y,34,34,apricot,copper,2);
            for(const j of [1,2])path('M'+(X+j*34/3)+' '+Y+'v34M'+X+' '+(Y+j*34/3)+'h34',copper,.8);
          }
          dot(182,y+3,3,copper);
        }else stack(187,y,36,3);
        text(187,y+(local?43:-35),local?'25 个 3×3 窗口':'全盘 5×5',14,ink,600);
        line(215,y,250,y);
        block(294,y,84,49,'编码','13 → 64');
        line(336,y,365,y);
        block(424,y,114,49,'残差块 × 3','64 通道');
        line(481,y,506,y);
        block(551,y,86,49,local?'取中心':'保留全盘','5×5 网格','#f4ece2',muted);
        path('M594 '+y+'H621V'+(local?190:152),edge,1.5,'',true);
      }
      path('M294 139V203M424 139V203',copper,1.5,'4 4');
      rect(311,155,97,32,paper,'none',3);text(359,176,'共享权重',15,copper,650);
      dot(621,171,17,apricot,copper,1.5);
      math(621,177,'μ',20,copper);
      text(620,78,'逐点平均',14,copper,650);
      line(638,171,660,171);block(696,171,68,54,'投影','1×1');line(730,171,755,171);
    }
    trainBand();
  }
  function mobileArchitecture(){
    const cnn=id==='A'||id==='B';
    board(62,104,58,-1,id==='D');
    line(94,104,155,104);stack(187,104,39,3);
    text(90,150,'5×5 棋盘 · 13 个平面',12.5,muted);
    text(291,99,cnn?'空间尺寸不变':id==='U'?'仅全盘':'全盘与局部',14,accent,650);
    text(291,120,cnn?'每层接 ReLU':id==='U'?'三组独立权重':'共用一套权重',12.5,muted);
    path('M187 132V160',edge,1.4);
    if(cnn||id==='U'){
      arrow(cnn?'M187 160V174H67V202':'M187 160V174H6V244H23');
      for(let i=0;i<3;i++){
        const x=67+123*i;
        if(i<2)line(x+(cnn?42:53),244,x+(cnn?74:79),244);
        if(cnn){
          stack(x,243,43,3+i*2);
          text(x,299,'3×3 卷积',13,ink,650);
          text(x,318,[64,128,256][i]+' 通道',13,accent,600);
        }else{
          residual(x-5,244,75,i+1);
          parameter(x,299,i+1);
        }
      }
      if(!cnn)text(280,172,'3×3 编码至 64 通道',12,muted);
      arrow((cnn?'M352':'M366')+' 244H373V338H190V353');
    }else{
      for(const [x,local] of [[93,false],[283,true]]){
        arrow('M187 160V168H'+x+'V188');
        text(x,205,local?'25 个 3×3 窗口':'全盘 5×5',13,ink,650);
        line(x,212,x,226);
        block(x,251,137,46,'编码 + 残差块 × 3','64 通道');
        line(x,275,x,289);
        text(x,306,local?'取各窗口中心':'保留全盘',13,muted);
        path('M'+x+' 312V324H190V331');
      }
      path('M162 251H214',copper,1.6,'4 3');
      dot(190,337,12,apricot,copper);math(190,342,'μ',16,copper);
      text(120,342,'逐点平均',12,copper);
    }
    text(190,367,(cnn?'':'1×1 投影  →  ')+'256 × 5 × 5 特征图',14,ink,650);
    for(const [x,t,sub,fill,col] of [[97,'策略头 · Policy','8 通道 · 200 → 26',parchment,umber],[283,'价值头 · Value','2 通道 · 50 → 64 → 1',blush,wine]]){
      arrow('M190 373V381H'+x+'V393');
      block(x,419,163,47,t,sub,fill,col);
    }
    trainBand();
  }
  const order=vals=>vals.map((_,i)=>i).sort((a,b)=>vals[b]-vals[a]||a-b);
  const visits=sample.steps[n],byPrior=order(sample.prior),byVisit=order(visits),picked=byVisit[0];
  function inference(){
    // The branch widths, counts and move overlays come from the same root.
    const pos=compact?[[91,95],[279,95],[99,305],[292,305]]:[[116,94],[381,94],[675,94],[953,94]];
    const step=(i,name)=>{
      const [x,y]=pos[i];text(x,y,'0'+(i+1)+'   '+name,compact?14:17,ink,650);
    };
    step(0,'局面编码');step(1,'策略与价值');step(2,'树搜索');step(3,n===128?'最终落子':'暂时领先');
    const bw=compact?94:127,off=compact?76:93;
    for(const i of [0,3]){
      const [x,y]=pos[i];
      board(x,y+off,bw,i===3?picked:-1,false,true);
      text(x,y+(compact?147:185),i===0?'第 12 手 · 白方行棋':label(picked)+'  ·  '+visits[picked]+' / '+n+' 次',compact?13:16,i?copper:muted,650);
    }
    const [x,y]=pos[1],x0=x-(compact?72:101);
    for(let i=0;i<4;i++){
      const a=byPrior[i],p=sample.prior[a],Y=y+(compact?28:37)+i*(compact?23:30),bw=compact?68:113;
      text(x0,Y+4,label(a),compact?12:15,ink,600,'start');
      rect(x0+29,Y-7,bw,11,'#eee4d8','none',1);
      rect(x0+29,Y-7,bw*p/.5,11,i?'#a07857':accent,'none',1);
      text(x0+bw+(compact?73:90),Y+4,(100*p).toFixed(1)+'%',compact?12:15,ink,500,'end');
    }
    text(x,y+(compact?122:160),'P  ·  合法着法前四名',compact?12:14,muted);
    math(x,y+(compact?146:185),'V = '+sample.value.toFixed(3),compact?16:19,wine);
    const [cx,cy]=pos[2],cy0=cy+(compact?36:44),cy1=cy+(compact?99:126);
    const actions=byVisit.filter(a=>visits[a]>0).slice(0,3);
    const rest=n-actions.reduce((t,a)=>t+visits[a],0);
    if(rest)actions.push(-1);
    for(const [k,a] of actions.entries()){
      const xx=cx+(k-(actions.length-1)*.5)*(compact?43:62),v=a<0?rest:visits[a],col=k?muted:accent;
      path('M'+cx+' '+cy0+'L'+xx+' '+cy1,col,1+5*v/n);
      dot(xx,cy1,compact?15:19,k?'#f4ece2':m.wash,col,1.4);
      text(xx,cy1+5,v,compact?13:15,col,700);
      text(xx,cy1+(compact?41:52),a<0?'其余':label(a),compact?12:15,col,600);
    }
    dot(cx,cy0,compact?17:22,ink);
    text(cx,cy0+5,n,compact?14:16,'white',700);
    if(compact){
      line(156,166,186,166);line(193,377,218,377);
      path('M12 268H368',rule,1);
      arrow('M280 250V268H98V282');
    }else{
      line(206,186,250,186);line(512,186,554,186);line(795,186,839,186);
      path('M24 299H1056',rule,1);
    }
    const sentence='策略首选 '+label(byPrior[0])+'    →    '+n+' 次模拟后'+(n===128?'落在':'领先的是')+' '+label(picked);
    text(w/2,h-(compact?24:22),sentence,compact?13.5:17,copper,650);
  }
  const title=flow?'推理流程':m.title;
  rect(0,0,w,h,paper,'none',0);
  text(compact?15:28,compact?31:36,'FIG. '+(flow?'2':'1'),compact?13:15,accent,750,'start','Arial,sans-serif');
  text(compact?69:102,compact?32:37,id+'  /  '+(compact?'':m.name+'   ·   ')+title,compact?14.5:20,ink,680,'start');
  const legend=flow?'MCTS · '+n+' / 128':sample.params.toLocaleString('en-US')+' 参数';
  text(w-(compact?14:26),compact?31:36,legend,compact?12:15,muted,550,'end');
  path('M'+(compact?14:24)+' '+(compact?50:55)+'H'+(w-(compact?14:24)),rule,1);
  if(flow)inference();else if(compact)mobileArchitecture();else architecture();
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="模型 '+id+' '+title+'" font-family="Arial, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif">'+
    '<defs><marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="'+edge+'"/></marker></defs>'+art+'</svg>';
}

function openModelGuide({id,flow,game,modal,close,choose}){
  const $=i=>document.getElementById(i);
  const options=Object.keys(modelInfo);
  let n=128;
  const steps=Object.keys(modelDemo.runs.D.steps).map(Number);
  modal('模型原理','<section id="modelGuide">'+
    '<div class="guideTabs" role="group" aria-label="切换模型">'+options.map(g=>'<button data-net="'+g+'"><strong>'+g+'</strong><span>'+modelInfo[g].name+'</span></button>').join('')+'</div>'+
    '<div class="guideBar"><div class="guideSwitch" role="group" aria-label="图解类型"><button data-view="arch">网络架构</button><button data-view="flow">推理流程</button></div>'+
    '<button id="saveFigure">'+icon('download',16)+'导出 SVG</button></div>'+
    '<div id="paper"></div>'+
    '<div id="timeline" hidden><span>模拟次数</span><div role="group" aria-label="模拟次数">'+steps.map(t=>'<button data-count="'+t+'">'+t+'</button>').join('')+'</div></div>'+
    '<div id="explanation" aria-live="polite"></div>'+
    '<details id="modelDetails"><summary></summary><div id="finePrint"></div></details>'+
    '<div class="guideFoot"><span>第 1,500 局快照 · 种子 11</span><button id="pickModel"></button></div></section>');
  const host=$('modelGuide'),small=window.matchMedia('(max-width: 730px)');
  const each=(selector,f)=>host.querySelectorAll(selector).forEach(f);
  function drawFigure(){
    $('paper').innerHTML=paperFigure(id,flow,n,small.matches,game);
  }
  function update(){
    const m=modelInfo[id],sample=modelDemo.runs[id];
    try {
      window.history.replaceState(null,'',location.pathname+location.search+(flow?'#pipeline-':'#models-')+id);
    } catch {}
    each('[data-net]',b=>b.setAttribute('aria-pressed',b.dataset.net===id));
    each('[data-view]',b=>b.setAttribute('aria-pressed',(b.dataset.view==='flow')===flow));
    each('[data-count]',b=>b.setAttribute('aria-pressed',Number(b.dataset.count)===n));
    $('timeline').hidden=!flow;
    drawFigure();
    const prior=sample.prior,counts=sample.steps[n];
    const high=a=>a.indexOf(Math.max(...a));
    const p=high(prior),v=high(counts),end=n===128;
    const lead='模型 '+id+' 最初给 '+label(p)+' 的权重最高（'+(100*prior[p]).toFixed(1)+'%）。'+
      n+' 次模拟后，'+label(v)+' 获得 '+counts[v]+' 次访问，'+(end?'白棋最终落在这里。':'目前排在首位。');
    const para=(t,s)=>'<p><strong>'+t+'</strong> '+s+'</p>';
    $('explanation').innerHTML=flow?
      para('同一局面',lead)+para('如何读图','P 是搜索前各个合法动作的相对偏好。V 表示对当前行棋方的局面评价，从 −1 到 +1。树枝越粗，这个动作被搜索的次数越多。'):
      para(m.name,m.lead+' '+m.logic)+para('对照要点',m.compare);
    $('modelDetails').querySelector('summary').textContent=flow?'输入特征、双头输出与搜索公式':'训练方法与四个模型对照';
    $('finePrint').innerHTML=flow?
      para('01　编码','每个交叉点记录 13 个数。当前和上一盘面的双方棋子占 4 个通道，上一手位置、执黑、上一手停手、手数占 4 个，合法点、提子点、双方只剩一口气的棋子占 4 个，最后一个表示离棋盘边缘的距离。')+
      para('02　网络','策略头用 1×1 卷积把 256 个通道压到 8 个，展平后把 200 个数映射成 26 个分数，对应 25 个交叉点和停手。只在合法动作上做 softmax 得到 P。价值头将通道压到 2 个，展平后经过 50 → 64 → 1 的全连接层，最后用 tanh 得到 V。')+
      para('03　蒙特卡洛树搜索','从根节点出发，每一步选取下式得分最高的分支。Q 是平均回报，N 是访问次数。第二项让搜索也尝试先验较高、尚未充分探索的动作。')+
      '<div class="equation">Q(s,a) + 1.2 P(s,a) √(1 + N(s)) / (1 + N(s,a))</div>'+
      para('04　回传与落子','遇到新局面时再用网络评估，终局则用真实胜负。回传时每换一方就翻转回报符号，并更新访问次数和平均回报。正式对局完成 128 次模拟后，选择根节点访问最多的动作。图中各阶段由网页同一套模型在打包时计算。'):
      '<table><thead><tr><th>模型</th><th>主干网络</th><th>训练对手</th><th>参数量</th></tr></thead><tbody>'+
      options.map((g,i)=>'<tr'+(g===id?' class="current"':'')+'><td>'+g+'</td><td>'+['三层卷积','三层卷积','双尺度共享','全盘独立块'][i]+'</td><td>'+(g==='A'?'当前版本':'对手池')+'</td><td>'+modelDemo.runs[g].params.toLocaleString('en-US')+'</td></tr>').join('')+
      '</tbody></table>'+
      para('对手抽样','A 始终与当前版本对弈。B、D、U 有历史快照后，每局按当前 50%、最近 20%、验证最佳 20%、早期 10% 抽取对手。多个类别可能指向同一快照，图中给出的是抽样权重。')+
      para('学习目标','策略头学习搜索得到的访问分布，价值头学习终局胜负。训练时通过旋转、翻转棋盘扩充样本。网页对局只做推理，不会更新权重。每个模型的策略头和价值头结构相同，各自训练权重。')+
      para('残差块','D、U 都用两次 3×3 卷积计算修正量，中间加 ReLU。将修正量与原特征相加后再用 ReLU 激活。图中的通道数写在空间尺寸前，参数量包含两个输出头和偏置。');
    $('pickModel').textContent='选用模型 '+id+' →';
  }
  each('[data-net]',b=>b.onclick=()=>{id=b.dataset.net;update();});
  each('[data-view]',b=>b.onclick=()=>{flow=b.dataset.view==='flow';$('modelDetails').open=false;update();});
  each('[data-count]',b=>b.onclick=()=>{n=Number(b.dataset.count);update();});
  $('pickModel').onclick=()=>{choose(id);close();};
  $('saveFigure').onclick=()=>{
    const svg=paperFigure(id,flow,n,false,game);
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download='FractalGo-'+id+(flow?'-search-'+n:'-architecture')+'.svg';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const dialog=$('modal');
  small.addEventListener('change',drawFigure);
  dialog.addEventListener('close',()=>{
    small.removeEventListener('change',drawFigure);
    host.remove();
    if(/^#(models|pipeline)/.test(location.hash)){
      try {window.history.replaceState(null,'',location.pathname+location.search+(document.querySelector('[data-mode=mind]')?.getAttribute('aria-pressed')==='true'?'#mind':''));}catch{}
    }
  },{once:true});
  update();
}
