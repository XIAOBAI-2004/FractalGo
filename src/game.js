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
