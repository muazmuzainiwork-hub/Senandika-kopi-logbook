// Preview uses an isolated, disposable in-memory database, never the live ledger.
import {createServer} from 'node:http';
import worker from '../dist/server/index.js';
import {localDb} from './local-db.mjs';
const env={DB:localDb()};
const port=Number(process.env.PORT||3000);
createServer(async(req,res)=>{
 try{
  const origin='http://'+req.headers.host;
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const request=new Request(origin+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});
  const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end(String(e));}
}).listen(port,'127.0.0.1',()=>console.log('Preview ready on port '+port));
