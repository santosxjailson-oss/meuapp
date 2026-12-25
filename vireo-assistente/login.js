/* tela de login: e-mail e senha, Google (OAuth com PKCE) e "Continuar sem conta" */
import { account, sbFetch, signIn } from './cloud.js';
import { $ } from './app.js';
import { ICON } from './icones.js';

const guestKey='mt-guest',pkceKey='mt-pkce';
const gate=$('gate'),form=$('login'),google=$('google'),eye=$('eye'),submit=form.querySelector('button.main');
const say=t=>{$('gatemsg').textContent=t};
const open=(msg='',back=false)=>{say(msg);$('back').hidden=!back;if(!gate.open)gate.showModal()};
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

async function enter(grant,body){await signIn(grant,body);gate.close()}
const busy=on=>{submit.disabled=google.disabled=on;submit.textContent=on?'Entrando…':'Entrar'};
const reason=s=>s===400?'E-mail ou senha incorretos.'
  :s===429?'Muitas tentativas. Aguarde um minuto.'
  :s>=500?'Serviço indisponível. Tente de novo em instantes.'
  :s?'Não foi possível entrar. Tente de novo.'
  :'Não foi possível entrar. Verifique a conexão.';
function showPassword(on){
  const label=on?'Ocultar senha':'Mostrar senha';
  form.password.type=on?'text':'password';
  eye.setAttribute('aria-label',label);eye.title=label;
  eye.innerHTML=on?ICON.eyeOff:ICON.eye;
}
showPassword(false);
eye.addEventListener('click',()=>showPassword(form.password.type==='password'));
gate.addEventListener('close',()=>{form.reset();showPassword(false)});
$('back').addEventListener('click',()=>gate.close());
// Voltar do Google pelo navegador pode restaurar a página com os botões travados.
addEventListener('pageshow',()=>busy(false));

form.addEventListener('submit',async e=>{
  e.preventDefault();
  busy(true);say('');
  try{await enter('password',{email:form.email.value.trim(),password:form.password.value})}
  catch(err){say(reason(err.status))}
  busy(false);
});

google.addEventListener('click',async()=>{
  say('');google.disabled=submit.disabled=true;
  const stop=msg=>{say(msg);google.disabled=submit.disabled=false};
  try{
    // Sem esta consulta, um provedor desligado leva a uma página de erro em JSON.
    if(!(await sbFetch('/auth/v1/settings')).external.google)return stop('O login com Google ainda não foi ativado.');
    const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));
    const challenge=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    sessionStorage.setItem(pkceKey,verifier);
    location.assign(sbFetch.url+'/auth/v1/authorize?'+new URLSearchParams({provider:'google',redirect_to:location.origin+location.pathname,code_challenge:challenge,code_challenge_method:'s256'}));
  }catch{stop('Não foi possível abrir o Google. Verifique a conexão.')}
});

$('guest').addEventListener('click',()=>{localStorage.setItem(guestKey,'1');gate.close()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-cloud=in],[data-cloud=out]');if(b)open('',b.dataset.cloud==='in')});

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
