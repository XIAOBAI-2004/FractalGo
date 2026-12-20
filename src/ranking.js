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
