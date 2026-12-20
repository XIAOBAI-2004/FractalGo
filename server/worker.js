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
