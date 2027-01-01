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
  assert.equal(imageUrl(env,origin,'PRD-1','catalog-'+hash+'.jpg','tile'),origin+'/photos/'+hash+'?size=tile');
  assert.equal(imageUrl(env,origin,'PRD-1','12.jpg','tile'),null,'legacy photos have no tile');
  assert.equal(imageUrl({...env,R2_PUBLIC_BASE:undefined},origin,'PRD-1','12.jpg'),null,'store-images retired');
});
test('only a matching active primary is served, without forwarding credentials',async()=>{
  const present={execute:async ({sql,args})=>{
    assert.ok(sql.includes("p.status='Active'") && sql.includes('i.is_primary=1'));
    assert.ok(args.includes('catalog-'+hash+'.jpg'));
    return {rows:[{}]};
  }};
  const load=(body=bytes)=>async(url,init)=>{
    assert.equal(url.href,env.CATALOG_API_URL+'/catalog/v1/public/photos/'+hash);
    assert.equal(init.redirect,'manual');
    assert.equal(init.headers,undefined,'the public route needs no key');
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

test('tiles come from the public tile route and must be WebP',async()=>{
  const present={execute:async()=>({rows:[{}]})};
  const webp=Buffer.concat([Buffer.from('RIFF'),Buffer.alloc(4),Buffer.from('WEBPVP8 '),Buffer.alloc(8)]);
  const load=(body,type='image/webp')=>async(url)=>{
    assert.equal(url.href,env.CATALOG_API_URL+'/catalog/v1/public/tiles/256/'+hash);
    return new Response(body,{headers:{'content-type':type}});
  };
  const ok=await sharedImage(env,hash,new Headers(),present,load(webp),'tile');
  assert.equal(ok.status,200);
  assert.equal(ok.headers.get('content-type'),'image/webp');
  assert.equal((await sharedImage(env,hash,new Headers(),present,load(bytes,'image/jpeg'),'tile')).status,502);
  assert.equal((await sharedImage(env,hash,new Headers(),present,load(Buffer.from('not a webp image')),'tile')).status,502);
});
