/* tela de login: e-mail e senha, Google (OAuth com PKCE) e "Continuar sem conta" */
import { account, sbFetch, signIn } from './cloud.js';
import { $ } from './app.js';

const guestKey='mt-guest',pkceKey='mt-pkce';
const gate=$('gate'),form=$('login');
const say=t=>{$('gatemsg').textContent=t};
const open=(msg='')=>{say(msg);if(!gate.open)gate.showModal()};
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

async function enter(grant,body){await signIn(grant,body);form.reset();gate.close()}

form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;say('');
  try{await enter('password',{email:form.email.value.trim(),password:form.password.value})}
  catch(err){say(err.status===400?'E-mail ou senha incorretos.':'Não foi possível entrar. Verifique a conexão.')}
  button.disabled=false;
});

$('google').addEventListener('click',async()=>{
  say('');
  try{
    // Sem esta consulta, um provedor desligado leva a uma página de erro em JSON.
    if(!(await sbFetch('/auth/v1/settings')).external.google)return say('O login com Google ainda não foi ativado.');
    const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
    const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    sessionStorage.setItem(pkceKey,verifier);
    location.assign(sbFetch.url+'/auth/v1/authorize?'+new URLSearchParams({provider:'google',redirect_to:location.origin+location.pathname,code_challenge:challenge,code_challenge_method:'s256'}));
  }catch{say('Não foi possível abrir o Google. Verifique a conexão.')}
});

$('guest').addEventListener('click',()=>{localStorage.setItem(guestKey,'1');gate.close()});
document.addEventListener('click',e=>{if(e.target.closest('[data-cloud=in],[data-cloud=out]'))open()});

// Volta do Google: troca o código pela sessão e tira os parâmetros do endereço.
async function start(){
  const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
  const get=k=>query.get(k)||hash.get(k);
  const code=query.get('code'),error=get('error');
  if(!code&&!error){
    if(!account()&&!localStorage.getItem(guestKey))open();
    return;
  }
  history.replaceState(null,'',location.pathname+(hash.has('error')?'':location.hash));
  const verifier=sessionStorage.getItem(pkceKey);
  sessionStorage.removeItem(pkceKey);
  if(error)return open(get('error_code')==='signup_disabled'?'Essa conta Google não está autorizada. Use o e-mail já cadastrado.':'O Google não concluiu o login. Tente de novo.');
  try{
    if(!verifier)throw Error();
    await enter('pkce',{auth_code:code,code_verifier:verifier});
  }catch{open('Não foi possível concluir o login com Google. Tente de novo.')}
}
start();
