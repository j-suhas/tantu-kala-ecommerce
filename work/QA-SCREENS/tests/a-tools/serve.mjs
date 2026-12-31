// The built folders on free ports of slot 25, with the policy of _headers (Cloudflare sends it, the test server does not)
import {createServer} from 'node:http';import {createStaticServer} from '../../../../scripts/uat/static-server.mjs';import {readFileSync} from 'node:fs';
for(const a of process.argv.slice(2)){const [dir,port]=a.split('=');const s=createStaticServer(dir);const csp=readFileSync(dir+'/_headers','utf8').match(/Content-Security-Policy: (.*)/)[1].replace(/; upgrade-insecure-requests/,'').replace("connect-src 'self'","connect-src 'self' http://localhost:9037");
 createServer((q,r)=>{r.setHeader('content-security-policy',csp);s.emit('request',q,r)}).listen(+port,'127.0.0.1',()=>console.log(dir,port));}
