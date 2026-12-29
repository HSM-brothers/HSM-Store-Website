import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { imageUrl, sharedImage } from '../src/index.ts';
const env={R2_PUBLIC_BASE:'https://r2.invalid/',CATALOG_API_URL:'https://catalog.invalid',CATALOG_API_KEY:'public-site-test-key'};
const origin='https://api.invalid',bytes=Buffer.from([255,216,255,2,3,4,255,217]);
const hash=createHash('sha256').update(bytes).digest('hex');
test('historic product keys and shared references both resolve',()=>{
  assert.equal(imageUrl(env,origin,'PRD-1','12.jpg'),'https://r2.invalid/products/PRD-1/12.jpg');
  assert.equal(imageUrl(env,origin,'PRD-1','catalog-'+hash+'.jpg'),origin+'/photos/'+hash);
  assert.equal(imageUrl(env,origin,'PRD-1','catalog-invalid.jpg'),null);
});
test('only a matching active primary is served, without forwarding credentials',async()=>{
  const present={execute:async ({sql,args})=>{
    assert.ok(sql.includes("p.status='Active'") && sql.includes('i.is_primary=1'));
    assert.ok(args.includes('catalog-'+hash+'.jpg'));
    return {rows:[{}]};
  }};
  const load=(body=bytes)=>async(url,init)=>{
    assert.equal(url.href,env.CATALOG_API_URL+'/catalog/v1/photos/'+hash);
    assert.equal(init.redirect,'manual');
    assert.equal(init.headers.Authorization,'Bearer '+env.CATALOG_API_KEY);
    return new Response(body,{headers:{'content-type':'image/jpeg','set-cookie':'hidden'}});
  };
  const get=(db,fn)=>sharedImage(env,hash,new Headers(),db,fn);
  assert.equal((await get({execute:async()=>({rows:[]})},()=>assert.fail())).status,404);
  assert.equal((await get(present,load('wrong'))).status,502);
  assert.equal((await get(present,async()=>Response.redirect('https://other.invalid'))).status,502);
  const binding={fetch(url,init){assert.equal(this,binding);return load()(url,init)}};
  const viaBinding=await sharedImage({...env,CATALOG:binding},hash,new Headers(),present);
  assert.equal(viaBinding.status,200);
  const response=await get(present,load());
  assert.equal(response.status,200);
  assert.equal(response.headers.has('set-cookie'),false);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
});
