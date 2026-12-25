// Retorno do Google sem navegador: node tests/login.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'..','login.js'),'utf8').replace(/^import .*$/gm,'');

async function run({search='',hash='',verifier,logged=false,guest=false,fail}){
  const r={calls:[],opened:false,url:null};
  const els={},el=id=>els[id]??={textContent:'',open:false,on:{},password:{},email:{value:''},addEventListener(e,f){this.on[e]=f},setAttribute(){},querySelector:()=>el('submit'),reset(){},close(){this.open=false},showModal(){this.open=r.opened=true}};
  r.el=el;
  const c={URLSearchParams,$:el,ICON:{},addEventListener(){},sbFetch(){},account:()=>logged,signIn:async(...a)=>{if(fail)throw {status:fail};r.calls.push(a)},
    location:{search,hash,pathname:'/'},history:{replaceState:(a,b,u)=>r.url=u},
    localStorage:{getItem:()=>guest?'1':null},sessionStorage:{getItem:()=>verifier??null,removeItem(){}},document:{addEventListener(){}}};
  vm.createContext(c);vm.runInContext(code,c);
  await new Promise(setImmediate);
  r.msg=el('gatemsg').textContent;
  return r;
}

(async()=>{
  assert.ok((await run({})).opened);
  assert.ok(!(await run({guest:true})).opened);
  assert.ok(!(await run({logged:true})).opened);

  let r=await run({search:'?code=abc',hash:'#dieta',verifier:'v'});
  assert.equal(JSON.stringify(r.calls),JSON.stringify([['pkce',{auth_code:'abc',code_verifier:'v'}]]));
  assert.equal(r.url,'/#dieta');
  assert.ok(!r.opened);

  r=await run({search:'?error=access_denied&error_code=signup_disabled',hash:'#error=access_denied'});
  assert.match(r.msg,/não está autorizada/);
  assert.equal(r.url,'/');

  r=await run({search:'?code=abc'}); // código sem verificador: não troca
  assert.equal(r.calls.length,0);
  assert.ok(r.opened);
  for(const [fail,msg] of [[400,/incorretos/],[429,/Muitas tentativas/],[503,/indisponível/],[undefined,null]]){
    r=await run({fail});
    await r.el('login').on.submit({preventDefault(){}});
    if(msg)assert.match(r.el('gatemsg').textContent,msg);else assert.equal(r.calls.length,1);
    assert.equal(r.el('submit').disabled,false);
  }
  console.log('OK');
})().catch(e=>{console.error(e);process.exitCode=1});
