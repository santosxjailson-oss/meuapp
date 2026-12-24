import './login.js'; // ordem de execução: não remova
/* aviso do fim do descanso com a tela bloqueada (Web Push); quem envia é supabase/functions/rest-push */
import { $, app, restEnd, setOnRest, toast } from './app.js';
import { account, sbFetch, setBeforeSignOut, withSession } from './cloud.js';
import { prefs, settingsKey } from './storage.js';

// Chave pública VAPID; a privada fica só nos segredos da função.
const VAPID='BKhja3RHdjBp5dvYVm_97sgI7aPOMHpufRE-7MRw-B7lwcm1xF2yCjBwJRg7oioafSLEAxeT_n6DhiWd-xUSYvE';
const subscription=async()=>(await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
// Em fila, para "+15 +15" não chegar fora de ordem. seconds: >0 agenda, 0 cancela, null apaga o aparelho.
let queue=Promise.resolve();
const send=seconds=>queue=queue.then(async()=>{
  const s=await subscription();
  if(s)await withSession(token=>sbFetch('/rest/v1/rpc/rest_schedule',{token,body:{p_endpoint:s.endpoint,p_seconds:seconds()}}));
}).catch(()=>{}); // sem rede, o cronômetro na tela continua valendo
setOnRest(()=>{if(prefs.push)send(()=>Math.max(0,Math.ceil((restEnd-Date.now())/1000)))});
const unsubscribe=async()=>{try{await(await subscription())?.unsubscribe()}catch{}};
const save=()=>{try{localStorage.setItem(settingsKey,JSON.stringify(prefs))}catch{}};
// Sem esperar a rede: o endereço cancelado morre e a linha órfã não recebe mais nada.
setBeforeSignOut(()=>{prefs.push=false;save();unsubscribe()});

async function enable(){
  if(!window.PushManager||!window.Notification)throw Error('Este navegador não aceita avisos. No iPhone, instale o Vireo na tela de início.');
  if(!account())throw Error('Entre numa conta para receber o aviso.');
  // Pedido antes de qualquer espera, ainda dentro do toque.
  if(await Notification.requestPermission()!=='granted')throw Error('As notificações estão bloqueadas neste navegador.');
  await navigator.serviceWorker.register('sw.js');
  const reg=await navigator.serviceWorker.ready;
  const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:VAPID});
  // Confere o servidor agora; depois, as falhas de envio ficam caladas.
  await withSession(token=>sbFetch('/rest/v1/rpc/rest_schedule',{token,body:{p_endpoint:s.endpoint,p_seconds:0}}));
}
app.addEventListener('change',async e=>{
  const t=e.target;
  if(t.dataset.pref!=='push')return;
  if(!t.checked){await send(()=>null);await unsubscribe();return}
  try{await enable()}
  catch(err){
    prefs.push=false;t.checked=false;save();unsubscribe();
    toast(err.name==='Error'?err.message:'Não foi possível ativar o aviso.');
  }
});
