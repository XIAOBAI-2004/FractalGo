// A local HTML file never contacts a server. GitHub Pages uses the public D1 API.
function createLeague({get,save,groups,icon,modal,records,selection}) {
  const $=id=>document.getElementById(id);
  const online=location.protocol!=='file:';
  const api=location.origin==='https://xiaobai-2004.github.io'
    ? 'https://fractalgo-challenge.rikujujoce95484.chatgpt.site/api/' : '/api/';
  const input=$('nickname');
  const normal=online?'昵称和战绩将公开。换浏览器后请使用新昵称。':'离线模式 · 仅统计此浏览器最近 200 局';
  const pending=new Map();
  const key=name=>name.toLowerCase();
  const percent=(wins,total)=>total?Number((wins/total*100).toFixed(1))+'%':'—';
  const unique=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  let owner=get('owner',''),round,loading=false,view=0;
  input.value=normalizeName(get('lastName',''));
  function tell(message='') {
    $('nameNote').textContent=message||(selection().power?'每局试下 1 次，预览对手的 3 个落点。仅记本机榜。':normal);
    $('nameNote').classList.toggle('warning',!!message);
    input.setAttribute('aria-invalid',String(!!message));
  }
  tell();
  input.oninput=()=>tell();
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('start').click();}};
  async function request(path,body) {
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),10000);
    try {
      const res=await fetch(api+path,{signal:ctl.signal,cache:'no-store',credentials:'omit',
        ...(body?{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)}:{})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||'排行榜暂不可用');
      return data;
    } finally {clearTimeout(timer);}
  }
  async function enter(launch,local=false) {
    if(loading) return;
    const name=normalizeName(input.value);
    if(!name) {tell('请输入 1–12 个汉字、字母、数字、下划线或短横线。');input.focus();return;}
    const {group,side,power}=selection();
    const match={name,id:unique(),ranked:online&&!local&&!power,group,side,power};
    loading=true;input.disabled=true;
    const buttons=[...document.querySelectorAll('#setup button,#again,#change,#share')];
    buttons.forEach(el=>el.disabled=true);
    const start=$('start'),label=start.innerHTML;
    try {
      if(match.ranked) {
        if(!owner) owner=unique();
        if(!save('owner',owner)) throw Error('storage');
        start.textContent='正在进入比赛…';
        const data=await request('start',{...match,owner});
        if(!normalizeName(data.name)) throw Error('service');
        match.name=data.name;
      }
      input.value=match.name;save('lastName',match.name);
      tell();round=match;input.blur();launch();
    }catch(err){
      if(err.message.includes('昵称已被')) tell('昵称已被其他浏览器使用，请换一个昵称。');
      else {
        modal('暂时无法进入排位赛','<p>请检查网络和浏览器存储权限后重试，也可以先进行本机练习。练习不计入在线排行榜。</p><div class="buttons"><button class="secondary" id="practice">本机练习</button><button class="primary" id="retryStart">重新连接</button></div>');
        $('practice').onclick=()=>{$('modal').close();enter(launch,true);};
        $('retryStart').onclick=()=>{$('modal').close();enter(launch);};
      }
    }finally{
      loading=false;input.disabled=false;buttons.forEach(el=>el.disabled=false);start.innerHTML=label;
    }
  }
  function localRows(group,power) {
    const map=new Map();
    for(const r of records()) {
      if(r.group!==group||!!r.power!==!!power||!normalizeName(r.name)||r.ranked) continue;
      const k=key(r.name),row=map.get(k)||{name:r.name,total:0,wins:0};
      row.total++;row.wins+=Number(r.win);map.set(k,row);
    }
    return rankRows([...map.values()]);
  }
  function submit(r) {
    if(pending.has(r.id))return pending.get(r.id);
    const work=request('finish',{id:r.id,owner,seq:r.seq,resign:r.resign}).then(data=>{
      if(data.model!==r.group||!Array.isArray(data.rows)) throw Error('response');
      r.pending=false;save('matches',records());return data.rows;
    }).finally(()=>pending.delete(r.id));
    pending.set(r.id,work);
    return work;
  }
  async function retry() {
    if(!online||!owner)return;
    for(const r of records().filter(r=>r.ranked&&r.pending)) {
      try {await submit(r);}catch {break;}
    }
  }
  window.addEventListener('online',retry);
  retry();
  function show(group) {
    const {power}=selection(),shared=online&&!power;
    modal(power?'读心术 · 本机榜':'挑战排行榜','<div id="league"><div id="boardTabs" role="group" aria-label="模型排行榜"></div><div id="boardInfo"></div><div id="scores" aria-live="polite"></div><small class="sortNote"></small></div>');
    for(const g of Object.keys(groups)){
      const t=document.createElement('button');
      t.type='button';t.textContent='模型 '+g;t.dataset.model=g;
      t.onclick=()=>load(g);$('boardTabs').append(t);
    }
    $('league').querySelector('.sortNote').textContent='按胜场从高到低排名，胜场相同比胜率，两项相同并列。认输计负。'+(shared?'':' 本机榜仅统计最近 200 局中的同模式对局。');
    async function load(g) {
      const token=++view,target=$('scores');
      document.querySelectorAll('#boardTabs button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.model===g)));
      $('boardInfo').innerHTML='<strong></strong><button class="quiet" id="refreshBoard">'+icon('refresh',15)+'刷新</button>';
      $('boardInfo').querySelector('strong').textContent=groups[g][0]+' · '+(shared?'公开榜':'本机榜');
      $('refreshBoard').onclick=()=>load(g);
      target.innerHTML='<p class="emptyRank">正在读取榜单…</p>';
      try {
        if(shared) await retry();
        const rows=shared?(await request('board?model='+g)).rows:localRows(g,power);
        if(token!==view||!target.isConnected)return;
        if(!Array.isArray(rows)) throw Error('response');
        const played=rows.reduce((n,r)=>n+r.total,0),wins=rows.reduce((n,r)=>n+r.wins,0);
        target.innerHTML='<div class="stats">'+['挑战者','总对局','挑战者胜率'].map(k=>'<div><b></b>'+k+'</div>').join('')+'</div>';
        target.querySelectorAll('.stats b').forEach((el,i)=>el.textContent=[rows.length,played,percent(wins,played)][i]);
        if(!rows.length) {
          target.insertAdjacentHTML('beforeend','<p class="emptyRank">还没有人挑战模型 '+g+'，来下第一局吧。</p>');return;
        }
        const mine=key(normalizeName(input.value));
        const table=document.createElement('table');
        table.innerHTML='<thead><tr><th>排名</th><th>昵称</th><th>胜</th><th>负</th><th>胜率</th></tr></thead>';
        const body=table.createTBody();
        for(const row of rows) {
          const tr=body.insertRow();
          if(mine&&mine===key(row.name))tr.className='mine';
          for(const v of [row.rank,row.name,row.wins,row.losses,percent(row.wins,row.total)])tr.insertCell().textContent=v;
        }
        target.append(table);
      }catch{
        if(token===view&&target.isConnected)target.innerHTML='<p class="emptyRank">暂时无法读取榜单，请检查网络后点刷新。</p>';
      }
    }
    load(group);
  }
  async function complete(r) {
    const panel=$('placement');
    if(!r.name||!r.id) return;
    panel.hidden=false;panel.dataset.match=r.id;
    if(!r.ranked&&online&&!r.power){panel.textContent='本机练习 · 不计入在线排行榜';return;}
    panel.textContent=r.ranked?'正在提交战绩…':'正在统计本机战绩…';
    try{
      const rows=r.ranked?await submit(r):localRows(r.group,r.power);
      if(panel.dataset.match!==r.id)return;
      const me=rows.find(x=>key(x.name)===key(r.name));
      if(!me)throw Error('missing');
      panel.innerHTML='<button id="viewRank">'+icon('trophy',17)+'<span></span></button>';
      $('viewRank').querySelector('span').textContent=(r.power?'读心术 · 本机 ':r.ranked?'':'本机 · ')+r.group+' 榜第 '+me.rank+' 名 · '+me.wins+' 胜 '+me.losses+' 负';
      $('viewRank').onclick=()=>show(r.group);
    }catch{
      if(panel.dataset.match!==r.id)return;
      panel.innerHTML='<button class="retry">战绩待同步 · 点击重试</button>';
      panel.querySelector('button').onclick=()=>complete(r);
    }
  }
  $('leaderboard').onclick=()=>show(selection().group);
  return {enter,complete,tell,get round(){return round;},resume(r){round=r;input.value=normalizeName(r?.name)||input.value;}};
}
