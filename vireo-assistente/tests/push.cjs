// Função rest-push com servidor falso: node tests/push.cjs
const fs=require('fs'),path=require('path'),assert=require('assert'),{stripTypeScriptTypes}=require('module'),{webcrypto}=require('crypto');
(async()=>{
  const code=stripTypeScriptTypes(fs.readFileSync(path.join(__dirname,'../../supabase/functions/rest-push/index.ts'),'utf8'));
  const pair=await webcrypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const env={SUPABASE_URL:'http://sb',SUPABASE_SERVICE_ROLE_KEY:'eyJx',VAPID_JWK:JSON.stringify(await webcrypto.subtle.exportKey('jwk',pair.privateKey))};
  const end=new Date(Date.now()+50).toISOString(),endpoint='https://fcm.googleapis.com/fcm/send/abc';
  let handler,claim=true,status=201,calls=[];
  const fetch=async(url,init={})=>{
    calls.push([init.method||'GET',url,init.headers]);
    if(url.startsWith(endpoint))return new Response(null,{status});
    if(init.method==='PATCH')return Response.json(claim?[{endpoint}]:[]);
    return Response.json(init.method?[]:[{endpoint,end_at:end}]);
  };
  new Function('Deno','fetch',code)({env:{get:k=>env[k]},serve:f=>(handler=f)},fetch);
  await handler();
  const push=calls.find(c=>c[1]===endpoint);
  assert(push,'não enviou');
  assert(Date.now()>=Date.parse(end),'enviou antes da hora');
  const [,token,k]=push[2].Authorization.match(/^vapid t=(.+), k=(.+)$/);
  const [h,p,s]=token.split('.');
  assert(await webcrypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pair.publicKey,Buffer.from(s,'base64url'),Buffer.from(h+'.'+p)),'assinatura inválida');
  assert.strictEqual(JSON.parse(Buffer.from(p,'base64url')).aud,'https://fcm.googleapis.com');
  assert.strictEqual(Buffer.from(k,'base64url').length,65);
  calls=[];claim=false;await handler();
  assert(!calls.some(c=>c[1]===endpoint),'enviou um descanso cancelado');
  calls=[];claim=true;status=410;await handler();
  assert(calls.some(c=>c[0]==='DELETE'),'não apagou a inscrição morta');
  console.log('ok push');
})();
