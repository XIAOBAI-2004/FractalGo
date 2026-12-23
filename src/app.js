'use strict';
document.addEventListener('DOMContentLoaded',()=>{
const $=id=>document.getElementById(id);
const game=makeGame(), assets=JSON.parse($('assets').textContent);
const colors=['','黑','白'];
let group='D',side=1,seq=[],state,mode='setup',worker=null,issue='',thinkTimer,noticeTimer;
let thinking=false, audio, lastResult, workerURL;
let power=location.hash==='#mind',aiming=false,trial=null;
function get(key,fallback) {
  try { return JSON.parse(localStorage.getItem('fg-'+key))??fallback; } catch { return fallback; }
}
function save(key,value) {
  try { localStorage.setItem('fg-'+key,JSON.stringify(value));return true; } catch {return false;}
}
let sound=get('sound',true),history=get('matches',[]);
function validMatch(r) {
  if(!r || !Object.keys(groups).includes(r.group) || ![1,2].includes(r.side) || !Array.isArray(r.seq) || r.seq.length>24) return false;
  try { game.replay(r.seq);return true; } catch {return false;}
}
history=Array.isArray(history)?history.slice(0,200).filter(r=>validMatch(r)&&Number.isFinite(r.time)):[];
const draw=gridView($('grid'),onPoint);
document.querySelectorAll('[data-icon]').forEach(el=>{
  const key=el.dataset.icon;
  el.insertAdjacentHTML('afterbegin',icon(key,key==='info'||key==='grid'?16:19));
});
function soundIcon(){
  $('sound').innerHTML=icon(sound?'sound':'muted',20);
  $('sound').title=sound?'关闭音效':'开启音效';
  $('sound').setAttribute('aria-label',$('sound').title);
}
function tone(freq=510) {
  if(!sound) return;
  try {
    audio??=new AudioContext();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
    const t=audio.currentTime;
    for(const [n,v] of [[1,.14],[1.61,.055],[3.07,.024]]) {
      const osc=audio.createOscillator(),vol=audio.createGain();
      osc.frequency.value=freq*n;
      vol.gain.setValueAtTime(v,t);
      vol.gain.exponentialRampToValueAtTime(.0001,t+.11/n);
      osc.connect(vol).connect(audio.destination);osc.start(t);osc.stop(t+.12);
    }
  } catch {}
}
soundIcon();
$('sound').onclick=()=>{sound=!sound;save('sound',sound);soundIcon();if(sound)tone();};
function note(text) {
  clearTimeout(noticeTimer);
  $('notice').hidden=!text;$('notice').textContent=text;
  if(text) noticeTimer=setTimeout(()=>{$('notice').hidden=true;},2000);
}
function modal(title,html) {
  $('modalTitle').textContent=title;
  $('content').innerHTML=html;
  if(!$('modal').open) $('modal').showModal();
  $('modal').scrollTop=0;
}
const close=()=>$('modal').close();
$('close').onclick=close;
$('modal').onclick=e=>{
  if(e.target!==$('modal'))return;
  const r=e.target.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close();
};
const article=(head,body)=>'<article><h3>'+head+'</h3><p>'+body+'</p></article>';
$('rules').onclick=()=>modal('比赛规则',
  article('黑先白后','从空棋盘开始，双方轮流在交叉点落一子，也可以停手。坐标从左上角 A1 到右下角 E5。橙色圆环标记上一手。')+
  article('提子与禁入点','横竖相连的同色棋子组成一块。与它们上下左右相邻的空点叫作“气”。一块棋的气全部被占，就会被提走。不能自杀，也不能立即回提使棋盘回到上一手之前。')+
  article('怎样获胜','满 24 手或双方连续停手即终局，停手也算一手。只数盘上剩余的棋子，每子 1 分，白方再加 2.5 分。分数高的一方获胜。空地和提走的棋子不计分。')+
  article('超能力 · 读心术','在首页选择读心术模式。轮到你时点「读心术」，试放一子。虚线圈表示试下，数字 1、2、3 表示对手优先考虑的应手。如果对手首选停手，会单独提示。你可以确认落子，也可以改下别处。看到预测后即用掉本局唯一一次机会。最后一手没有应手，无法使用。此模式仅记本机榜。')+
  '<small>比赛中不能悔棋。中途认输记为负局。</small>');
const guideLink=location.hash.match(/^#(models|pipeline)(?:-([ABDU]))?$/);
function showGuide(id=group,flow=false) {
  openModelGuide({id,flow,game,modal,close,choose:g=>{group=g;select();}});
}
$('about').onclick=()=>showGuide();
const league=createLeague({get,save,groups,icon,modal,records:()=>history,selection:()=>({group,side,power})});
function selectMode(enabled) {
  power=enabled;
  document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String((el.dataset.mode==='mind')===power)));
  $('start').innerHTML=icon(power?'eye':'play',19)+(power?'开始读心对局':'开始挑战');
  league.tell();
  try {window.history.replaceState(null,'',location.pathname+location.search+(power?'#mind':''));} catch {}
}
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>selectMode(el.dataset.mode==='mind'));
window.addEventListener('hashchange',()=>{
  if(mode!=='setup')return;
  const link=location.hash.match(/^#(models|pipeline)(?:-([ABDU]))?$/);
  if(link) showGuide(link[2]||group,link[1]==='pipeline');
  else selectMode(location.hash==='#mind');
});
function select() {
  document.querySelectorAll('[data-group]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.group===group));
  document.querySelectorAll('[data-side]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.side===side));
}
for(const [g,[name,color]] of Object.entries(groups)) {
  const el=document.createElement('button');
  el.dataset.group=g;el.style.setProperty('--wash',color+'10');
  el.innerHTML='<span class="letter">'+g+'</span><span class="desc">'+name+'</span>'+figure(g)+icon('tick',17,'tick');
  el.setAttribute('aria-label','模型 '+g+' '+name);
  el.onclick=()=>{group=g;select();};
  $('models').append(el);
}
document.querySelectorAll('[data-side]').forEach(el=>el.onclick=()=>{side=+el.dataset.side;select();});
function stop() {
  clearTimeout(thinkTimer);worker?.terminate();worker=null;thinking=false;
  if(workerURL) {URL.revokeObjectURL(workerURL);workerURL=null;}
}
function setup() {
  stop();note('');mode='setup';
  selectMode(power);
  document.body.classList.remove('playing');
  $('setup').hidden=false;$('match').hidden=true;
  $('board').title='示例棋局，挑战从空盘开始';
  $('field').setAttribute('aria-label',$('board').title);
  draw(game.replay(modelDemo.moves),false);
  select();
}
function start(moves=[],preview=null) {
  stop();note('');mode='play';seq=moves.slice();issue='';state=game.replay(seq);
  aiming=false;trial=null;
  // Restore a spent preview without writing its hypothetical move into the game.
  if(power && league.round?.used && state.color===side && canPreview() && preview!==game.PASS && state.moves.has(preview)) {
    trial={move:preview,position:state.play(preview)};
  }
  $('placement').hidden=true;$('placement').dataset.match='';
  $('setup').hidden=true;$('match').hidden=false;
  document.body.classList.add('playing');
  $('board').title='';$('field').setAttribute('aria-label','比赛棋盘');
  window.scrollTo(0,0);
  update();
}
$('start').onclick=()=>{tone(430);league.enter(()=>start());};
function onPoint(i) {
  if(mode==='setup') return note('这是示例棋局，点击「开始挑战」从空盘对弈');
  if(mode!=='play'||state.color!==side||thinking) return;
  if(trial) return note('请先确认试下，或选择「换个位置」');
  if(!state.moves.has(i)) return note(state.illegal[i]);
  if(aiming) {
    if(i===game.PASS) return;
    aiming=false;note('');
    trial={move:i,position:state.play(i)};
    render();think();return;
  }
  play(i);
}
function canPreview() {
  return state.ply+1<game.LIMIT && state.moves.size>1;
}
function play(i) {
  if(mode!=='play'||!state.moves.has(i)) return;
  const c=state.color;
  state=state.play(i);seq.push(i);
  tone(i===25?300:c===1?490:650);
  note(state.captured.length?colors[c]+'方提走 '+state.captured.length+' 子':'');
  update(true);
}
function saveGame() {
  save('current',{side,group,seq,round:league.round,preview:trial?.move??null});
}
function update(animate=false) {
  if(state.terminal) return finish(false);
  saveGame();
  render(animate);
  if(trial||state.color!==side) think();
}
function fail() {
  stop();
  if(trial) {
    trial=null;league.round.used=false;
    saveGame();render();note('读心失败，次数已保留，请重试');return;
  }
  issue='模型未能运行。请重试，或换用新版 Chrome 或 Safari 打开。';render();
}
function think() {
  if(mode!=='play'||(state.color===side&&!trial)||thinking) return;
  issue='';thinking=true;
  const t0=performance.now();
  try {
    if(!worker) {
      const code=[makeGame,makeAI,runWorker].map(f=>f.toString()).join('\n')+'\nrunWorker();';
      workerURL=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      worker=new Worker(workerURL);
      const instance=worker;
      worker.onerror=()=>{if(instance===worker) fail();};
      worker.onmessage=({data})=>{
        if(instance!==worker||mode!=='play'||!thinking) return;
        if(data.progress) {
          $('turnInfo').textContent='搜索 '+data.progress+' / 128';
          return;
        }
        if(data.error||!(trial?.position??state).moves.has(data.action)) return fail();
        if(trial) {
          if(!Array.isArray(data.points)) return fail();
          thinking=false;
          trial.points=data.points;trial.action=data.action;
          league.round.used=true;
          saveGame();render();tone(770);return;
        }
        thinkTimer=setTimeout(()=>{
          if(instance!==worker||mode!=='play') return;
          thinking=false;play(data.action);
        },Math.max(0,420-(performance.now()-instance.started)));
      };
      worker.postMessage({weights:assets[group],group,simd:assets.simd,scalar:assets.scalar});
    }
    worker.started=t0;
    worker.postMessage({moves:trial?[...seq,trial.move]:seq,preview:!!trial});
  } catch {fail();}
}
function finish(resign) {
  stop();mode='done';aiming=false;trial=null;
  const win=!resign&&((state.score>0)===(side===1));
  lastResult={...league.round,group,side,seq:seq.slice(),win,resign,time:Date.now(),pending:!!league.round?.ranked};
  history=[lastResult,...history].slice(0,200);
  save('current',null);
  if(!save('matches',history)) note('浏览器未允许保存，请下载成绩图');
  render(true);
  league.complete(lastResult);
}
const resultName=r=>r.win?'挑战成功':r.resign?'已认输':'挑战失败';
function reason(r) {
  const s=game.replay(r.seq);
  return r.resign?colors[r.side]+'方认输':(s.passes>=2?'连续停手':'满 24 手')+' · '+colors[s.score>0?1:2]+'方胜 '+Math.abs(s.score)+' 分';
}
function confirmResign(){
  modal('确认认输？','<p>本局会立即结束，并在战绩中记为负局。</p><div class="buttons"><button class="secondary" id="back">继续对局</button><button class="primary" id="confirm">确认认输</button></div>');
  $('back').onclick=close;
  $('confirm').onclick=()=>{close();if(mode==='play') finish(true);};
}
function renderTrial() {
  const ready=!!trial.points,move=label(trial.move);
  $('status').textContent=ready?'读心结果':'正在读心…';
  $('turnInfo').textContent=ready?'试下不计手数':'搜索中';
  $('statusNote').textContent='若你下在 '+move+(ready?'，模型 '+group+' 首选'+(trial.action===game.PASS?'停手':' '+label(trial.action)):'，模型 '+group+' 会怎么下？');
  const panel=$('outlook');
  panel.innerHTML='<div class="forecastList"></div><small></small>';
  if(ready) {
    panel.firstChild.innerHTML=trial.points.map((p,i)=>'<div><span class="pos'+i+'">'+(i+1)+'</span>'+label(p)+'</div>').join('');
    panel.lastChild.textContent=(trial.points.length?'数字表示应手优先级。':'对手没有可落子的地方。')+'本局读心术已用完。';
  } else panel.lastChild.textContent='虚线圈标记试下位置，尚未落子。';
  $('controls').innerHTML='<div class="buttons"><button id="discard" class="secondary">换个位置</button><button id="commit" class="primary">就下 '+move+'</button></div>';
  $('commit').disabled=!ready;
  $('commit').onclick=()=>{
    const i=trial.move;
    trial=null;play(i);
  };
  $('discard').textContent=ready?'换个位置':'取消试下';
  $('discard').onclick=()=>{
    if(thinking) stop();
    trial=null;note('');saveGame();render();
  };
}
function renderSkill(human) {
  if(aiming) {
    $('status').textContent='选择试下位置';
    $('statusNote').textContent='点一个空位预览对手的应手，看到结果后消耗 1 次。';
    $('controls').innerHTML='<button id="cancelMind" class="secondary">取消读心</button>';
    $('cancelMind').onclick=()=>{aiming=false;note('');render();};
    return;
  }
  const btn=document.createElement('button'),used=league.round.used;
  btn.id='mind';btn.className='secondary';
  btn.disabled=used||!human||!canPreview();
  btn.innerHTML=icon('eye',18)+'读心术<small>'+(used?'已用':human&&!canPreview()?'不可用':'×1')+'</small>';
  btn.onclick=()=>{aiming=true;note('');render();};
  $('pass').before(btn);
}
function render(animate=false) {
  const done=mode==='done',human=state.color===side;
  if(done && $('confirm') && $('modal').open) close();
  draw(trial?.position??state,!done&&human&&!trial,animate,trial);
  $('players').hidden=$('summary').hidden=!!trial;
  $('outlook').hidden=!trial;
  $('status').textContent=done?resultName(lastResult):issue?'模型暂停':human?'轮到你落子':'模型 '+group+' 思考中';
  $('counter').textContent=state.ply+' / 24 手';
  $('track').style.width=state.ply/24*100+'%';
  $('statusNote').textContent=done?reason(lastResult):issue||(state.last===25?'上一手停手，再停一手即终局':state.ply?colors[3-state.color]+'方落在 '+label(state.last)+(state.captured.length?'，提走 '+state.captured.length+' 子':''):human?'黑方先行，点击棋盘交叉点落子':'你执白，等待黑方落子');
  $('players').innerHTML=[1,2].map(c=>'<div class="player '+(!done&&state.color===c?'active':'')+'"><strong>'+stone(c)+(c===side?'你':'模型 '+group)+'</strong><small><b>'+state.stones[c]+'</b> 子<span>'+colors[c]+'方'+(c===2?' +2.5':'')+'</span></small></div>').join('');
  if(league.round?.name) {
    const who=$('players').children[side-1].querySelector('strong');
    const nick=document.createElement('span');
    nick.textContent=league.round.name;nick.title=league.round.name;
    who.replaceChild(nick,who.lastChild);
  }
  $('summary').textContent=(done?'最终得分':'盘面得分')+'　黑 '+state.stones[1]+'　白 '+(state.stones[2]+game.KOMI);
  $('log').innerHTML=seq.map((a,i)=>'<span title="第 '+(i+1)+' 手">'+stone(i%2+1)+label(a)+'</span>').join('');
  $('log').scrollTop=$('log').scrollHeight;
  $('turnInfo').textContent=done?'对局结束':human?'你执'+colors[side]:issue?'':'搜索中';
  if(trial) {
    renderTrial();
  } else if(done) {
    $('controls').innerHTML='<div class="buttons"><button id="change" class="secondary">更换模型</button><button id="again" class="primary">再来一局</button></div><button id="share" class="quiet">'+icon('save',16)+'保存成绩图</button>';
    $('again').onclick=()=>{if(!league.round?.name)return setup();if(!league.round.ranked&&location.protocol!=='file:')return league.enter(()=>start(),true);league.enter(()=>start());};
    $('change').onclick=setup;
    $('share').onclick=()=>share(lastResult);
  } else {
    $('controls').innerHTML='<div class="buttons"><button id="resign" class="secondary">认输</button><button id="pass" class="primary">'+(issue?'重试':human?'停手':'思考中…')+'</button></div>';
    $('pass').disabled=!human&&!issue;
    $('pass').onclick=()=>{if(issue){issue='';render();think();}else onPoint(25);};
    $('resign').onclick=confirmResign;
    if(power) renderSkill(human);
  }
}
const dateText=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
$('records').onclick=()=>{
  const n=history.length,w=history.filter(r=>r.win).length;
  modal('我的战绩','<div class="stats">'+[[n,'总场次'],[w,'胜局'],[n?Math.round(w/n*100)+'%':'—','胜率']].map(([v,k])=>'<div><b>'+v+'</b>'+k+'</div>').join('')+'</div><small>仅保存在当前浏览器中，最多保留最近 200 局。'+(n?'点击记录可保存成绩图。':'完成第一局挑战后即可查看记录。')+'</small><div class="history">'+history.map((r,i)=>'<button data-record="'+i+'"><span>模型 '+r.group+' · 你执'+colors[r.side]+'<small>'+dateText(r.time)+'</small></span><span>'+(r.win?'<b>胜</b>':r.resign?'认输':'负')+'　'+r.seq.length+' 手</span>'+icon('save')+'</button>').join('')+'</div>');
  document.querySelectorAll('[data-record]').forEach(el=>{
    const r=history[+el.dataset.record],name=normalizeName(r.name);
    if(name) el.querySelector('small').textContent=(r.power?'读心术 · ':'')+name+' · '+dateText(r.time)+(r.pending?' · 待同步':'');
    el.onclick=()=>share(r);
  });
};
function share(r) {
  modal('保存成绩图','<div class="cardPreview"><img id="card" alt="本局成绩和终局棋盘"><small>手机上也可以长按图片保存</small></div><input id="name" maxlength="14" autocomplete="off" aria-label="昵称" placeholder="昵称（选填）"><div class="buttons"><button class="primary" id="save">'+icon('save')+'下载 PNG</button></div>');
  const card=$('card'), name=$('name');
  name.value=normalizeName(r.name);
  let frame;
  function preview(){
    cancelAnimationFrame(frame);
    card.src=scoreImage(r,name.value.trim()||'挑战者');
  }
  preview();
  name.oninput=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(preview);};
  $('save').onclick=()=>{
    preview();
    const a=document.createElement('a');
    a.href=card.src;a.download='FractalGo-'+r.group+'-'+r.time+'.png';a.click();close();
  };
}
function scoreImage(r,name) {
  const s=game.replay(r.seq),canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=1220;
  const ctx=canvas.getContext('2d');
  const theme=getComputedStyle(document.documentElement);
  const color=key=>theme.getPropertyValue('--'+key).trim();
  const accent=color('accent'),ink=color('type'),dim=color('dim');
  const text=(str,x,y,size,fill=ink,bold=false)=>{
    ctx.font=(bold?'600 ':'400 ')+size+'px system-ui, sans-serif';
    ctx.fillStyle=fill;ctx.fillText(str,x,y,830);
  };
  ctx.fillStyle=color('base');ctx.fillRect(0,0,960,1220);
  ctx.fillStyle=accent;
  for(const [x,y] of [[65,53],[87,53],[65,75]]) ctx.fillRect(x,y,17,17);
  ctx.fillStyle=ink;ctx.beginPath();ctx.arc(95.5,83.5,8.5,0,Math.PI*2);ctx.fill();
  text('FractalGo',121,85,36,ink,true);
  text(r.power?'读心术对局':'围棋挑战赛',715,85,35,dim);
  text(name+'  ·  '+resultName(r),65,181,54,r.win?accent:ink,true);
  const detail=(r.resign||s.passes>=2?s.ply+' 手 · ':'')+reason(r);
  text('执'+colors[r.side]+'挑战模型 '+r.group+'    /    '+detail,65,247,32,color('body-text'));
  const boardColor=ctx.createLinearGradient(155,309,800,900);
  boardColor.addColorStop(0,color('board-light'));
  boardColor.addColorStop(.5,color('board-mid'));
  boardColor.addColorStop(1,color('board-shade'));
  ctx.fillStyle=boardColor;ctx.fillRect(128,282,704,704);
  for(let i=0;i<5;i++){
    text('ABCDE'[i],212+i*130,313,21,color('board-ink'));
    text(String(i+1),146,381+i*130,21,color('board-ink'));
  }
  ctx.strokeStyle=color('board-line');ctx.lineWidth=2;
  for(let i=0;i<5;i++) {
    const j=220+i*130;
    ctx.beginPath();ctx.moveTo(j,374);ctx.lineTo(j,894);ctx.moveTo(220,j+154);ctx.lineTo(740,j+154);ctx.stroke();
  }
  s.board.forEach((v,i)=>{
    if(!v)return;
    const x=220+i%5*130,y=374+Math.floor(i/5)*130;
    const fill=ctx.createRadialGradient(x-17,y-26,1,x,y,51);
    fill.addColorStop(0,v===1?'#706a65':'#fff');
    fill.addColorStop(.5,v===1?'#252321':'#fffaf1');
    fill.addColorStop(1,v===1?'#0c0b0b':'#b5a693');
    ctx.save();ctx.shadowColor='#0009';ctx.shadowBlur=12;ctx.shadowOffsetY=6;
    ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,51,0,Math.PI*2);ctx.fill();ctx.restore();
    if(i===s.last) {
      ctx.strokeStyle=v===1?accent:color('marker-dark');ctx.lineWidth=3;
      ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.stroke();
    }
  });
  text('黑方 '+s.stones[1]+' 分    /    白方 '+(s.stones[2]+2.5)+' 分（含 2.5 分贴子）',65,1053,34);
  text(dateText(r.time)+'    ·    5 × 5    ·    每手搜索 128 次',65,1145,28,dim);
  return canvas.toDataURL();
}
const saved=get('current',null);
if(validMatch(saved)){
  try {
    if(game.replay(saved.seq).terminal) throw Error();
    side=saved.side;group=saved.group;league.resume(saved.round);
    selectMode(!!saved.round?.power&&!saved.round.ranked);select();start(saved.seq,saved.preview);
  } catch {setup();}
} else setup();
if(guideLink&&mode==='setup')showGuide(guideLink[2]||group,guideLink[1]==='pipeline');
});
