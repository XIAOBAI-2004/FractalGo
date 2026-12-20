// Course rules: indices 0..24 in row-major order, action 25 passes.
function makeGame() {
  const PASS = 25, LIMIT = 24, KOMI = 2.5;
  const points = Array.from({length:25}, (_,i)=>i);
  const adj = points.map(i=>points.filter(j=>Math.abs(i%5-j%5)+Math.abs((i/5|0)-(j/5|0))===1));
  function position(board, previous, ply, last, passes, captured) {
    const color = ply%2+1, terminal = ply>=LIMIT || passes>=2;
    const moves = new Map(), atari = [[],[],[]], illegal = [];
    const seen = new Set(), live = new Set(), take = points.map(()=>[]);
    function placed(i,dead) {
      const b=board.slice();
      b[i]=color;
      for(const j of dead) b[j]=0;
      return b;
    }
    if(!terminal) {
      for (const i of points) {
        const c=board[i];
        if(!c || seen.has(i)) continue;
        const group=[i], liberties=new Set();
        seen.add(i);
        for(const j of group) for(const k of adj[j]) {
          if (!board[k]) liberties.add(k);
          else if(board[k]===c && !seen.has(k)) { group.push(k); seen.add(k); }
        }
        if(liberties.size===1) {
          atari[c].push(...group);
          if(c!==color) take[liberties.values().next().value].push(...group);
        } else if(c===color) for(const l of liberties) live.add(l);
      }
      for(const i of points) {
        if(board[i]) illegal[i]='这里已有棋子';
        else if(take[i].length) {
          if(placed(i,take[i]).every((x,k)=>x===previous[k])) illegal[i]='打劫，不能立即回提';
        } else if(!live.has(i) && adj[i].every(j=>board[j])) illegal[i]='禁入点，落子后无气';
        if(!illegal[i]) moves.set(i,take[i]);
      }
      moves.set(PASS,[]);
    }
    const stones = [0,0,0];
    for(const c of board) stones[c]++;
    return {board,previous,ply,last,passes,captured,color,terminal,stones,moves,atari,illegal,
      score: stones[1]-stones[2]-KOMI,
      play(i) {
        if(!moves.has(i)) throw Error('非法着法 '+i);
        const dead=moves.get(i), pass=i===PASS;
        return position(pass?board:placed(i,dead),board,ply+1,i,pass?passes+1:0,dead);
      }};
  }
  function replay(seq=[]) {
    const empty=new Uint8Array(25);
    return seq.reduce((s,i)=>s.play(i), position(empty,empty,0,-1,0,[]));
  }
  function encode(s,x) {
    const {board,previous,color,last,ply,moves,atari}=s;
    for(const i of points) {
      const o=i*13, r=i/5|0, c=i%5;
      x[o]=board[i]===color;
      x[o+1]=board[i]===3-color;
      x[o+2]=last===i;
      x[o+3]=color===1;
      x[o+4]=last===PASS;
      x[o+5]=ply/LIMIT;
      x[o+6]=moves.has(i);
      x[o+7]=moves.get(i)?.length>0;
      x[o+8]=atari[color].includes(i);
      x[o+9]=atari[3-color].includes(i);
      x[o+10]=previous[i]===color;
      x[o+11]=previous[i]===3-color;
      x[o+12]=Math.min(r,c,4-r,4-c)/2;
    }
  }
  return {PASS,LIMIT,KOMI,replay,encode};
}

function normalizeName(value) {
  if(typeof value!=='string') return '';
  const name=value.normalize('NFKC').trim();
  return /^[\p{L}\p{N}_-]{1,12}$/u.test(name) ? name : '';
}

// Integer cross-products avoid rounding win rates before comparing players.
function rankRows(rows) {
  const compare=(a,b)=>b.wins-a.wins || b.wins*a.total-a.wins*b.total;
  const result=rows.map(({name,total,wins})=>({name,total,wins,losses:total-wins}));
  result.sort((a,b)=>compare(a,b)||(a.name<b.name?-1:a.name>b.name?1:0));
  result.forEach((r,i)=>{
    r.rank=i && compare(r,result[i-1])===0 ? result[i-1].rank : i+1;
  });
  return result;
}

// The build prepends the browser's makeGame, normalizeName and rankRows.
const ORIGIN='https://xiaobai-2004.github.io';
const HOME=ORIGIN+'/FractalGo/';
const game=makeGame();
const validId=s=>typeof s==='string' && /^[0-9a-f]{32}$/.test(s);
const validGroup=g=>['A','B','D','U'].includes(g);

function response(data, status=200) {
  return new Response(status===204?null:JSON.stringify(data),{status,headers:{
    'Content-Type':'application/json; charset=utf-8',
    'Access-Control-Allow-Origin':ORIGIN,
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type',
    'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff'
  }});
}
const error=(message,status=400)=>response({error:message},status);
function standings(db,model){
  return db.prepare(`SELECT p.display AS name, COUNT(*) AS total, SUM(g.won) AS wins
    FROM games g JOIN players p ON p.nickname=g.nickname
    WHERE g.model=? AND g.won IS NOT NULL GROUP BY g.nickname, p.display`).bind(model);
}

async function begin(db,{name,owner,id,group,side}) {
  const display=normalizeName(name);
  if(!display || !validGroup(group) || ![1,2].includes(side)) return error('昵称、模型或执子颜色无效');
  const key=display.toLowerCase();
  const [, , check]=await db.batch([
    db.prepare('INSERT OR IGNORE INTO players (nickname,display,owner) VALUES (?,?,?)').bind(key,display,owner),
    db.prepare(`INSERT OR IGNORE INTO games (id,nickname,model,side)
      SELECT ?,nickname,?,? FROM players WHERE nickname=? AND owner=?`).bind(id,group,side,key,owner),
    db.prepare(`SELECT p.display AS name FROM players p JOIN games g USING(nickname)
      WHERE p.nickname=? AND p.owner=? AND g.id=? AND g.model=? AND g.side=? AND g.won IS NULL`).bind(key,owner,id,group,side)
  ]);
  return check.results.length ? response(check.results[0]) : error('这个昵称已被其他浏览器使用，请换一个昵称。',409);
}

async function finish(db,{owner,id,seq,resign}) {
  if(!Array.isArray(seq)||seq.length>24||!seq.every(Number.isInteger)||typeof resign!=='boolean')
    return error('棋谱格式不正确');
  const match=await db.prepare(`SELECT g.side,g.model FROM games g JOIN players p USING(nickname)
    WHERE g.id=? AND p.owner=?`).bind(id,owner).first();
  if(!match) return error('没有找到这场比赛',404);
  let state;
  try {state=game.replay(seq);} catch {return error('棋谱包含非法落子');}
  if(resign===state.terminal) return error('终局状态与棋谱不一致');
  const won=Number(!resign && (state.score>0)===(match.side===1));
  // First successful submission wins. A dropped response can be retried safely.
  const [,saved,board]=await db.batch([
    db.prepare('UPDATE games SET won=?, finished_at=? WHERE id=? AND won IS NULL').bind(won,Date.now(),id),
    db.prepare('SELECT won FROM games WHERE id=?').bind(id),
    standings(db,match.model)
  ]);
  if(saved.results[0].won!==won) return error('本局已按先前的结果计分',409);
  return response({model:match.model,rows:rankRows(board.results)});
}

async function serve(request,db) {
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/')) return Response.redirect(HOME,302);
  const origin=request.headers.get('Origin');
  if(origin && origin!==ORIGIN && origin!==url.origin) return error('请从比赛页面访问',403);
  if(request.method==='OPTIONS') return response(null,204);
  if(request.method==='GET' && url.pathname==='/api/board') {
    const model=url.searchParams.get('model');
    if(!validGroup(model)) return error('模型不存在');
    const {results}=await standings(db,model).all();
    return response({model,rows:rankRows(results)});
  }
  if(request.method!=='POST'||!['/api/start','/api/finish'].includes(url.pathname)) return error('接口不存在',404);
  if(Number(request.headers.get('Content-Length'))>2048) return error('请求过大',413);
  let body;
  try {
    const raw=await request.text();
    if(raw.length>2048) return error('请求过大',413);
    body=JSON.parse(raw);
  } catch {return error('无效请求');}
  if(!validId(body?.id)||!validId(body?.owner)) return error('对局标识无效');
  return url.pathname==='/api/start'?begin(db,body):finish(db,body);
}

export default {
  async fetch(request,env) {
    try {return await serve(request,env.DB);}
    catch {return error('排行榜暂时不可用，请稍后重试。',503);}
  }
};
