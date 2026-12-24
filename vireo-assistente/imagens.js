import './app.js'; // ordem de execução: não remova
import { $, esc, norm } from './app.js';
import { currentExercise, muscle } from './dashboard.js';
/* Imagens do Free Exercise DB (https://github.com/yuhonas/free-exercise-db).
   O README do projeto avisa que as imagens não devem ser consideradas domínio público:
   elas são carregadas de lá, sem cópia neste repositório. Revise os direitos antes de publicar. */
const IMG_BASE='https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/';
// Nome na ficha → [id no Free Exercise DB, é só um movimento parecido?]
const IMAGES=new Map([
  ['Supino reto com halteres','Dumbbell_Bench_Press'],
  ['Supino inclinado com halteres','Incline_Dumbbell_Press'],
  ['Supino reto na máquina','Machine_Bench_Press'],
  ['Supino inclinado na máquina','Leverage_Incline_Chest_Press'],
  ['Crucifixo na máquina','Butterfly'],
  ['Remada baixa','Seated_Cable_Rows'],
  ['Remada com peito apoiado','Dumbbell_Incline_Row'],
  ['Puxada frontal neutra','V-Bar_Pulldown'],
  ['Puxada supinada','Underhand_Cable_Pulldowns'],
  ['Desenvolvimento com halteres','Dumbbell_Shoulder_Press'],
  ['Elevação lateral','Side_Lateral_Raise'],
  ['Rosca direta na barra W','EZ-Bar_Curl'],
  ['Rosca inclinada com halteres','Incline_Dumbbell_Curl'],
  ['Rosca martelo','Hammer_Curls'],
  ['Agachamento no Smith até o banco','Smith_Machine_Squat',true],
  ['Agachamento goblet até o banco','Goblet_Squat',true],
  ['Step-up em banco baixo','Dumbbell_Step_Ups'],
  ['Terra romeno com halteres','Stiff-Legged_Dumbbell_Deadlift',true],
  ['Cadeira extensora','Leg_Extensions'],
  ['Elevação pélvica','Barbell_Hip_Thrust'],
  ['Panturrilha em pé','Standing_Calf_Raises'],
  ['Panturrilha sentada','Seated_Calf_Raise'],
  ['Prancha','Plank'],
  ['Dead bug','Dead_Bug'],
].map(([name,id,near])=>[name.toLowerCase(),[id,near]]));
/* Desenhos do Workout Guide (https://github.com/bryllim/workout-guide), CC BY-SA 4.0: três quadros, traço branco. */
export const DRAW_BASE='https://cdn.jsdelivr.net/npm/@bryllim/workout-guide@1.0.0/';
export const DRAWINGS=new Map(Object.entries({
  'Supino reto com halteres':'dumbbell-bench-press','Supino inclinado com halteres':'incline-dumbbell-press',
  'Supino reto na máquina':'machine-chest-press','Supino inclinado na máquina':['machine-chest-press',true],
  'Crucifixo na máquina':'pec-deck','Remada baixa':'seated-row','Remada com peito apoiado':'chest-supported-row',
  'Puxada frontal neutra':['close-grip-lat-pulldown',true],'Puxada supinada':['lat-pulldown',true],
  'Desenvolvimento com halteres':'seated-dumbbell-press','Elevação lateral':'lateral-raise',
  'Rosca direta na barra W':'ez-bar-curl','Rosca inclinada com halteres':'incline-dumbbell-curl','Rosca martelo':'hammer-curl',
  'Agachamento no Smith até o banco':['smith-machine-squat',true],'Agachamento goblet até o banco':['goblet-squat',true],
  'Step-up em banco baixo':'step-up','Terra romeno com halteres':'dumbbell-romanian-deadlift','Cadeira extensora':'leg-extension',
  'Elevação pélvica':'hip-thrust','Panturrilha em pé':'standing-calf-raise','Panturrilha sentada':'seated-calf-raise',
  'Prancha':'plank','Dead bug':'dead-bug',
}).map(([name,v])=>[name.toLowerCase(),[].concat(v)]));
function drawing(e){
  const found=DRAWINGS.get(norm(e.name))||(foundImages()[norm(e.name)]?.draw?[foundImages()[norm(e.name)].draw]:null);
  if(!found||!/^[a-z0-9-]+$/.test(found[0]))return'';
  const[slug,near]=found;
  return `<figure class="exfig draw"><div class="anim">${[1,2,3].map(i=>`<img src="${DRAW_BASE}assets/${slug}/frame-${i}.png" alt="${i===1?esc(e.name)+', desenho do movimento':''}" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div><figcaption class="mute">${near?'Movimento parecido, não idêntico. ':''}Desenho: <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noopener">Workout Guide</a> e Everkinetic, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-SA 4.0</a></figcaption></figure>`;
}
// Preferência entre desenho e foto, válida para todos os exercícios.
const KIND_STORE='mt-view';
const kindPref=()=>{const k=localStorage.getItem(KIND_STORE);return['foto','musculo'].includes(k)?k:'desenho'};
function media(e){
  const all=[['foto','Foto',photos(e)],['desenho','Desenho',drawing(e)],['musculo','Grupo muscular',muscleMap(e)]].filter(x=>x[2]);
  if(all.length<2)return all[0]?.[2]||'';
  // Nem todo exercício tem as três: sem a preferida, mostra o desenho ou a primeira.
  const has=k=>all.some(x=>x[0]===k),on=[kindPref(),'desenho'].find(has)||all[0][0];
  return `<div class="media"><div class="days kinds" role="group" aria-label="Tipo de imagem">${all.map(([k,label])=>`<button type="button" data-kind="${k}" aria-pressed="${k===on}">${label}</button>`).join('')}</div>${all.map(([k,,html])=>`<div data-show="${k}"${k===on?'':' hidden'}>${html}</div>`).join('')}</div>`;
}
document.addEventListener('click',ev=>{
  const kind=ev.target.closest?.('[data-kind]')?.dataset.kind;if(!kind)return;
  try{localStorage.setItem(KIND_STORE,kind)}catch{}
  // Troca sem redesenhar a tela, para não perder o foco nem o que está aberto.
  for(const box of document.querySelectorAll('.media')){
    if(!box.querySelector(`[data-show="${kind}"]`))continue;
    box.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===kind));
    box.querySelectorAll('[data-show]').forEach(d=>d.hidden=d.dataset.show!==kind);
  }
});

/* imagens achadas pela IA, por nome do exercício: {id} | {url,page,credit} | {none}; `draw` é o desenho */
export const FOUND_STORE='mt-images';
export const foundImages=()=>{try{return JSON.parse(localStorage.getItem(FOUND_STORE))||{}}catch{return{}}};
// Ordem: escolha do usuário, nome conhecido, achado da IA.
function imageOf(e){
  const chosen=e.img||currentExercise(e)?.img;if(chosen)return{id:chosen};
  const known=IMAGES.get(norm(e.name));if(known)return{id:known[0],near:known[1]};
  const found=foundImages()[norm(e.name)];return found&&!found.none?found:null;
}
function photos(e){
  const f=imageOf(e);if(!f)return'';
  if(f.url){
    if(!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(f.url))return'';
    return `<figure class="exfig single"><div><img src="${esc(f.url)}" alt="${esc(e.name)}" loading="lazy" referrerpolicy="no-referrer"></div><figcaption class="mute">Escolhida pela IA. <a href="${esc(/^https:\/\/commons\.wikimedia\.org\//.test(f.page)?f.page:'https://commons.wikimedia.org')}" target="_blank" rel="noopener">${esc(f.credit)}, Wikimedia Commons</a></figcaption></figure>`;
  }
  return `<figure class="exfig"><div class="anim">${['início','fim'].map((p,i)=>`<img src="${imgUrl(f.id,i)}" alt="${esc(e.name)}, ${p} do movimento" loading="lazy" referrerpolicy="no-referrer">`).join('')}</div><figcaption class="mute">${f.near?'Movimento parecido, não idêntico. ':''}${f.ai?'Escolhida pela IA. ':''}Imagens: Free Exercise DB</figcaption></figure>`;
}
/* desenho próprio do corpo (frente e costas), com o grupo trabalhado em destaque */
const BODY=cx=>`<circle cx="${cx}" cy="18" r="12"/><path d="M${cx-8} 30h16l18 10 8 58-9 2-9-44-2 40 4 22-3 92h-12l-3-78-3 78h-12l-3-92 4-22-2-40-9 44-9-2 8-58z"/>`;
const pair=(cx,dx,cy,rx,ry)=>[-1,1].map(s=>`<ellipse cx="${cx+s*dx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`).join('');
const MUSCLES={
  Peito:pair(50,9,50,9,8),Ombros:pair(50,22,44,7,7)+pair(150,22,44,7,7),'Bíceps':pair(50,27,64,5,11),
  'Abdômen':'<rect x="41" y="61" width="18" height="34" rx="7"/>',Pernas:pair(50,9,135,7,24)+pair(150,9,142,7,20),
  Costas:'<path d="M134 42h32l-7 40-9 10-9-10z"/>','Tríceps':pair(150,27,64,5,11),'Glúteos':pair(150,8,107,8,10),Panturrilhas:pair(50,9,181,5,16)+pair(150,9,181,5,16),
};
function muscleMap(e){
  const g=muscle(currentExercise(e)||e),group=MUSCLES[g]?g:foundImages()[norm(e.name)]?.group;
  if(!MUSCLES[group])return'';
  return `<figure class="musc"><svg viewBox="0 0 200 206" role="img" aria-label="Músculo trabalhado: ${esc(group)}"><g class="body">${BODY(50)}${BODY(150)}</g><g class="hit">${MUSCLES[group]}</g></svg><figcaption><span class="mute">Músculo trabalhado</span><strong>${esc(group)}</strong></figcaption></figure>`;
}
/* começa recolhido; o que foi aberto continua aberto quando a tela é redesenhada */
const openDemos=new Set();
export function figure(e){
  const body=media(e),name=norm(e.name);if(!body)return'';
  return `<details class="demo" data-demo="${esc(name)}"${openDemos.has(name)?' open':''}><summary>${photos(e)||drawing(e)?'Ver execução':'Ver músculo trabalhado'}</summary><div class="demobody">${body}</div></details>`;
}
document.addEventListener('toggle',ev=>{const name=ev.target.dataset?.demo;if(name)ev.target.open?openDemos.add(name):openDemos.delete(name)},true);

/* Catálogo completo: carregado só quando alguém busca uma imagem. */
const imgUrl=(id,i=0)=>IMG_BASE+encodeURIComponent(id)+'/'+i+'.jpg';
const CATALOG_URL='https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json';
let catalog;
export const loadCatalog=()=>catalog??=fetch(CATALOG_URL).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(err=>{catalog=null;throw err});
// O catálogo é em inglês: cada termo em português vale por qualquer uma das traduções.
const TERMS={curvada:'bent over|bent-over',curvado:'bent over|bent-over',bulgaro:'split squat',supino:'bench press|chest press',rosca:'curl',remada:'row',puxada:'pulldown',agachamento:'squat',terra:'deadlift',romeno:'romanian|stiff',elevacao:'raise|thrust|bridge',lateral:'lateral|side',frontal:'front',panturrilha:'calf|calves',ombro:'shoulder',ombros:'shoulder',peito:'chest',costas:'back|lats',perna:'leg',pernas:'leg',gluteo:'glute',gluteos:'glute',abdominal:'crunch|sit-up|abdominals',prancha:'plank',flexao:'push-up|pushup',fixa:'pull-up|chin',halter:'dumbbell',halteres:'dumbbell',barra:'barbell|bar',maquina:'machine|leverage',polia:'cable',cabo:'cable',inclinado:'incline',inclinada:'incline',declinado:'decline',sentado:'seated',sentada:'seated',pe:'standing',desenvolvimento:'shoulder press|military press',crucifixo:'fly|butterfly',afundo:'lunge',avanco:'lunge',extensora:'leg extension',flexora:'leg curl',encolhimento:'shrug',mergulho:'dip',paralelas:'dip',testa:'skull|lying triceps',martelo:'hammer',pelvica:'hip thrust|glute bridge',banco:'bench|box',elastico:'band',corda:'rope',unilateral:'one-arm|single'};
export const plain=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function searchCatalog(list,query){
  const words=plain(query).split(/\s+/).filter(w=>w&&!['de','do','da','com','na','no','em','a','o','e','ate','levantamento','exercicio'].includes(w)).map(w=>(TERMS[w]||w).split('|'));
  if(!words.length)return[];
  const scored=list.map(x=>{const text=plain([x.name,x.equipment,...x.primaryMuscles].join(' '));return[words.filter(alts=>alts.some(a=>new RegExp('\\b'+a).test(text))).length,x]}).filter(s=>s[0]);
  const best=Math.max(0,...scored.map(s=>s[0]));
  return scored.filter(s=>s[0]===best).map(s=>s[1]).sort((a,b)=>a.name.length-b.name.length).slice(0,24);
}
export const picker=id=>`<input type="hidden" id="fimg" value="${esc(id||'')}"><label>Imagem<input id="fimgq" type="search" autocomplete="off" placeholder="Buscar: supino, rosca, squat…"></label><div id="fimgcur"></div><div id="fimgres" class="imgres" aria-live="polite"></div>`;
export function bindPicker(){
  const input=$('fimg'),search=$('fimgq'),list=$('fimgres');
  const show=()=>{$('fimgcur').innerHTML=input.value?`<div class="imgcur"><img src="${imgUrl(input.value)}" alt="Imagem escolhida"><button class="link" type="button">Voltar ao automático</button></div>`:'';const b=$('fimgcur').querySelector('button');if(b)b.onclick=()=>{input.value='';show()}};
  // Enter na busca não pode salvar o formulário.
  search.onkeydown=ev=>{if(ev.key==='Enter')ev.preventDefault()};
  search.oninput=async()=>{
    const q=search.value.trim();if(q.length<2){list.innerHTML='';return}
    let all;try{all=await loadCatalog()}catch{list.innerHTML='<p class="mute">Não foi possível carregar o catálogo. Verifique a internet.</p>';return}
    if(q!==search.value.trim())return;
    list.innerHTML=searchCatalog(all,q).map(x=>`<button type="button" data-img="${esc(x.id)}"><img src="${imgUrl(x.id)}" alt="" loading="lazy"><span>${esc(x.name)}</span></button>`).join('')||'<p class="mute">Nada encontrado. Tente o nome em inglês.</p>';
  };
  list.onclick=ev=>{const b=ev.target.closest('[data-img]');if(!b)return;input.value=b.dataset.img;search.value='';list.innerHTML='';show()};
  show();
}
// Sem internet ou com o arquivo fora do ar, o cartão fica sem a figura.
document.addEventListener('error',ev=>{if(ev.target.tagName==='IMG')ev.target.closest('.exfig')?.remove()},true);
