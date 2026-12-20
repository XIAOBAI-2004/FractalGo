// Node 22.14+ development server. SQLite is in memory unless DB_FILE is set.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import worker from '../dist/server/index.js';
export function createDB(file=':memory:'){
  const sql=new DatabaseSync(file);
  if(!sql.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='games'").get()){
    sql.exec(readFileSync('drizzle/0000_challenge.sql','utf8'));
  }
  return {
    prepare(query){
      const stmt=sql.prepare(query);
      return {bind(...args){return {
        first:()=>stmt.get(...args),
        all:()=>({results:stmt.all(...args)})
      };}};
    },
    batch(stmts){
      sql.exec('BEGIN');
      try{const results=stmts.map(s=>s.all());sql.exec('COMMIT');return results;}
      catch(e){sql.exec('ROLLBACK');throw e;}
    },
    close(){sql.close();}
  };
}
export function serve(file,port=0){
  const DB=createDB(process.env.DB_FILE);
  const server=createServer(async(req,res)=>{
    const uri=new URL(req.url,'http://127.0.0.1:'+server.address().port);
    if(uri.pathname==='/'||uri.pathname==='/index.html'){
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
      return res.end(readFileSync(file));
    }
    if(!uri.pathname.startsWith('/api/')){res.writeHead(404);return res.end();}
    const data=[];
    for await(const chunk of req)data.push(chunk);
    const response=await worker.fetch(new Request(uri,{method:req.method,headers:req.headers,body:data.length?Buffer.concat(data):undefined}),{DB});
    res.writeHead(response.status,Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.on('close',()=>DB.close());
  return server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
}
if(process.argv[1]===new URL(import.meta.url).pathname || process.argv[1]===decodeURIComponent(new URL(import.meta.url).pathname))
  serve(process.argv[2]||'index.html',Number(process.env.PORT)||8736);
