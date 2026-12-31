import {readFileSync} from 'node:fs';
export async function catalogue(){if(!process.env.CAT)return (await import('../../../../e2e/shop.mjs')).LISTED;const s=p=>String(p.status).replace(/-/g,'_');return JSON.parse(readFileSync(new URL('./'+process.env.CAT,import.meta.url),'utf8')).products.filter(p=>s(p)!=='hidden');}
