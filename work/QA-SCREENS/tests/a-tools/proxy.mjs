// The test shop behind a server that acts like Cloudflare static assets: 307 to the slash, _headers policy, delay option
import http from 'node:http';
http.createServer((q,r)=>{const [path,qs]=q.url.split('?');
 if(!path.endsWith('/')&&!/\.[a-z0-9]+$/i.test(path)){r.writeHead(307,{location:path+'/'+(qs?'?'+qs:'')});return r.end();}
 if(path.endsWith('/index.html')){r.writeHead(307,{location:path.slice(0,-10)});return r.end();}
 http.get({port:4571,path:q.url,headers:{host:'localhost:4571'}},a=>{r.writeHead(a.statusCode,{...a.headers,'cache-control':'public, max-age=0, must-revalidate'});a.pipe(r)});
}).listen(4599,()=>console.log('up'));
