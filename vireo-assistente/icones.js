// Biblioteca Lucide 1.87.0 animada em CSS. Licença (ISC e MIT) em icones.json.
// Módulo sem dependências nem efeito ao carregar: fica fora da corrente de importação.
// Cópias fixas da saída de icone(), para telas que montam HTML sem esperar o JSON.
// O CSS da animação delas fica no fim de style.css.
export const ICON={
  eye:'<svg class="a-eye" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle class="e2" pathLength="1" cx="12" cy="12" r="3"/></svg>',
  eyeOff:'<svg class="a-eye-off" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path class="e2" pathLength="1" d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path class="e3" pathLength="1" d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path class="e4" pathLength="1" d="m2 2 20 20"/></svg>',
  plus:'<svg class="a-plus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M5 12h14"/><path class="e2" pathLength="1" d="M12 5v14"/></svg>',
  minus:'<svg class="a-minus" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M5 12h14"/></svg>',
  play:'<svg class="a-play" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>',
  pause:'<svg class="a-pause" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect class="e1" pathLength="1" x="14" y="3" width="5" height="18" rx="1"/><rect class="e2" pathLength="1" x="5" y="3" width="5" height="18" rx="1"/></svg>',
  left:'<svg class="a-chevron-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="m15 18-6-6 6-6"/></svg>',
  right:'<svg class="a-chevron-right" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="m9 18 6-6-6-6"/></svg>',
  up:'<svg class="a-arrow-up" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="m5 12 7-7 7 7"/><path class="e2" pathLength="1" d="M12 19V5"/></svg>',
  down:'<svg class="a-arrow-down" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M12 5v14"/><path class="e2" pathLength="1" d="m19 12-7 7-7-7"/></svg>',
  go:'<svg class="a-arrow-right" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M5 12h14"/><path class="e2" pathLength="1" d="m12 5 7 7-7 7"/></svg>',
  close:'<svg class="a-x" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M18 6 6 18"/><path class="e2" pathLength="1" d="m6 6 12 12"/></svg>',
  check:'<svg class="a-check" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="e1" pathLength="1" d="M20 6 9 17l-5-5"/></svg>',
  dot:'<svg class="a-dot" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="e1" pathLength="1" cx="12" cy="12" r="1"/></svg>'};

let lib; const styled = new Set();

const carregar = () => lib ??= fetch(new URL('./icones.json', import.meta.url))
  .then(r => { if (!r.ok) throw Error('icones.json'); return r.json(); })
  .then(d => ({ formas: d.icons, anim: new Map(d.hand.concat(d.spec.map(genAnim)).map(a => [a[0], a])) }))
  .catch(err => { lib = null; throw err; });

/* SVG animado pronto para innerHTML; '' se o nome não existe. Anima ao passar o ponteiro ou focar
   o botão/link que o contém, ou dentro de um elemento com a classe `anima`. */
export async function icone(name, size = 22) {
  const { formas, anim } = await carregar();
  if (!anim.has(name) || !Object.hasOwn(formas, name)) return '';
  if (!styled.has(name)) {
    styled.add(name);
    const el = document.createElement('style');
    el.textContent = `.a-${name} *{transform-box:view-box}`
      + anim.get(name)[2].replace(/@(?=[ >])/g, `:is(.anima,button:hover,button:focus-visible,a:hover,a:focus-visible) .a-${name}`).replace(/%(?=[a-z])/g, `lc-${name}-`)
      + `@media (prefers-reduced-motion:reduce){.a-${name} *{animation:none!important}}`;
    document.head.append(el);
  }
  const corpo = formas[name].map((e, i) => e.replace(/^<(\w+)/, `<$1 class="e${i + 1}" pathLength="1"`)).join('');
  return `<svg class="a-${name}" width="${Number(size)}" height="${Number(size)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
}

// Turns a rule spec [name, verb, targets, noun, dir] into [name, story, css, true]. "@" is the scope, "%" the keyframe prefix.
const genAnim = ([name, verb, tg, noun, dirS, bb]) => {
  const t = tg && tg.length ? tg : null;
  const S = t ? `@ :is(${t.map(i => '.e' + i).join(',')})` : '@>*';
  const ids = t || [];
  const box = o => t && bb ? `transform-origin:${bb[0]}px ${o === 'b' ? bb[3] : o === 't' ? bb[2] : bb[1]}px;` : t ? `transform-box:fill-box;transform-origin:${o === 'b' ? '50% 100%' : o === 't' ? '50% 0' : 'center'};` : `transform-origin:${o === 'b' ? '12px 22px' : o === 't' ? '12px 2px' : '12px 12px'};`;
  const [dx, dy] = dirS ? dirS.split(',').map(Number) : [0, -1];
  const dw = (dy < 0 ? 'up' : dy > 0 ? 'down' : '') + (dx && dy ? ' and ' : '') + (dx > 0 ? 'right' : dx < 0 ? 'left' : '');
  const N = noun ? `The ${noun}` : '';
  const stag = (k, n = 24) => Array.from({ length: t ? ids.length : n }, (_, i) => i ? `@ .e${t ? ids[i] : i + 1}{animation-delay:${(i * k).toFixed(2)}s}` : '').join('');
  let c = '', story = '';
  switch (verb) {
    case 'draw': c = `${S}{stroke-dasharray:1 2;animation:%d 2s ease-out infinite both}${stag(.12)}@keyframes %d{0%,8%{stroke-dashoffset:1.02}50%,100%{stroke-dashoffset:0}}`;
      story = noun === 'slash' ? 'Gets struck through' : noun === 'lines' ? 'Its lines write themselves in' : `${N || 'It'} draws itself in`; break;
    case 'sketch': c = `${S}{stroke-dasharray:1 2;animation:%d 2.6s ease-in-out infinite both}${stag(.1)}@keyframes %d{0%{stroke-dashoffset:1.02}55%,100%{stroke-dashoffset:0}}`; story = 'Sketches itself, stroke by stroke'; break;
    case 'write': c = `${S}{stroke-dasharray:1 2;animation:%d 2.4s ease-in-out infinite both}${stag(.15)}@keyframes %d{0%{stroke-dashoffset:1.02}45%,100%{stroke-dashoffset:0}}`; story = 'Writes itself in, line by line'; break;
    case 'turn': c = t ? `${S}{${box()}animation:%t 1.8s cubic-bezier(.6,0,.3,1.3) infinite}@keyframes %t{0%{transform:rotate(0) scale(1)}40%{transform:rotate(90deg) scale(1.15)}60%,100%{transform:rotate(90deg) scale(1)}}`
      : `${S}{${box()}animation:%t 3s cubic-bezier(.6,0,.3,1) infinite}@keyframes %t{0%{transform:rotate(0)}70%,100%{transform:rotate(360deg)}}`;
      story = t ? `${N} turns into place` : 'Turns all the way around'; break;
    case 'pulse': c = `${S}{${box()}animation:%p 1.6s ease-in-out infinite}@keyframes %p{0%,50%,100%{transform:scale(1)}25%{transform:scale(1.18)}}`; story = N ? `${N} pulses` : 'Pulses with a little energy'; break;
    case 'pop': c = `${S}{${box()}animation:%p 2s cubic-bezier(.3,1.4,.5,1) infinite both}${stag(.1)}@keyframes %p{0%{transform:scale(0);opacity:0}30%{transform:scale(1.12);opacity:1}42%,100%{transform:scale(1);opacity:1}}`; story = N ? `${N} pops in` : 'Pops into place'; break;
    case 'nudge': c = `${S}{animation:%n 1.6s ease-in-out infinite}@keyframes %n{0%,70%,100%{transform:translate(0,0)}30%{transform:translate(${dx * 3}px,${dy * 3}px)}45%{transform:translate(${-dx * .8}px,${-dy * .8}px)}58%{transform:translate(${dx * .4}px,${dy * .4}px)}}`;
      story = noun ? `The arrow nudges ${dw}` : `Nudges ${dw}`; break;
    case 'shoot': c = `${S}{animation:%s 1.8s ease-in-out infinite}@keyframes %s{0%,15%{transform:translate(0,0);opacity:1}45%{transform:translate(${dx * 8}px,${dy * 8}px);opacity:0}46%{transform:translate(${-dx * 7}px,${-dy * 7}px);opacity:0}75%,100%{transform:translate(0,0);opacity:1}}`; story = `Shoots ${dw}, then comes back around`; break;
    case 'spin': c = `${S}{${box()}animation:%s 1.6s cubic-bezier(.6,0,.3,1) infinite}@keyframes %s{0%{transform:rotate(0)}70%,100%{transform:rotate(${dx < 0 ? -360 : 360}deg)}}`; story = N ? `${N} spin around` : 'Goes all the way around'; break;
    case 'rock': c = `${S}{${box()}animation:%r 1.8s ease-in-out infinite}@keyframes %r{0%,75%,100%{transform:rotate(0)}30%{transform:rotate(-18deg)}55%{transform:rotate(6deg)}}`; story = 'Rocks back, then forward'; break;
    case 'bars': c = `${S}{transform-box:fill-box;transform-origin:50% 100%;animation:%b 2.2s cubic-bezier(.3,1.3,.5,1) infinite both}${stag(.12)}@keyframes %b{0%{transform:scaleY(0)}35%,100%{transform:scaleY(1)}}`; story = 'Its bars grow, one by one'; break;
    case 'waves': c = `${S}{animation:%w 1.8s ease-out infinite both}${stag(.15)}@keyframes %w{0%{opacity:.15}15%,60%{opacity:1}75%,100%{opacity:.15}}`; story = 'Sends out its signal, wave by wave'; break;
    case 'beat': c = `${S}{${box()}animation:%h 1.3s ease-in-out infinite}@keyframes %h{0%{transform:scale(1)}12%{transform:scale(1.16)}22%{transform:scale(.96)}32%{transform:scale(1.1)}46%,100%{transform:scale(1)}}`; story = N ? `${N} beats` : 'Beats: lub, then dub'; break;
    case 'twinkle': c = `${S}{${box()}animation:%k 2s ease-in-out infinite}@keyframes %k{0%,100%{transform:scale(1) rotate(0)}30%{transform:scale(.75) rotate(-15deg)}60%{transform:scale(1.1) rotate(8deg)}}`; story = N ? `${N} twinkles` : 'Twinkles'; break;
    case 'swing': c = `${S}{${box('t')}animation:%s 1.8s ease-in-out infinite}@keyframes %s{0%{transform:rotate(0)}8%{transform:rotate(12deg)}20%{transform:rotate(-10deg)}32%{transform:rotate(7deg)}44%{transform:rotate(-4deg)}56%{transform:rotate(2deg)}66%,100%{transform:rotate(0)}}`; story = N ? `${N} swings` : 'Swings from the top'; break;
    case 'flicker': c = `${S}{animation:%f 1.8s linear infinite}@keyframes %f{0%,100%{opacity:1}8%{opacity:.15}14%{opacity:1}20%{opacity:.3}26%{opacity:1}}`; story = N ? `${N} flickers` : 'Flickers to life'; break;
    case 'drift': c = `${S}{animation:%d 3s ease-in-out infinite}@keyframes %d{0%,100%{transform:translateX(0)}50%{transform:translateX(1.8px)}}`; story = 'Drifts by'; break;
    case 'sway': c = `${S}{${box('b')}animation:%s 2.8s ease-in-out infinite}@keyframes %s{0%,100%{transform:rotate(0)}30%{transform:rotate(-5deg)}70%{transform:rotate(4deg)}}`; story = 'Sways gently'; break;
    case 'ring': c = `${S}{${box()}animation:%r 1.6s ease-in-out infinite}@keyframes %r{0%,35%,100%{transform:rotate(0)}5%,15%{transform:rotate(-12deg)}10%,20%{transform:rotate(12deg)}25%{transform:rotate(-8deg)}30%{transform:rotate(6deg)}}`; story = 'Rattles for attention'; break;
    case 'wave': c = `${S}{${box('b')}animation:%w 1.8s ease-in-out infinite}@keyframes %w{0%,50%,100%{transform:rotate(0)}10%,30%{transform:rotate(12deg)}20%,40%{transform:rotate(-7deg)}}`; story = 'Swings into action'; break;
    case 'drive': c = `${S}{animation:%c 2.6s ease-in-out infinite}@keyframes %c{0%,10%{transform:translateX(0);opacity:1}45%{transform:translateX(16px);opacity:0}46%{transform:translateX(-16px);opacity:0}80%,100%{transform:translateX(0);opacity:1}}`; story = 'Heads off, then comes back around'; break;
    case 'blink': c = `${S}{${box()}animation:%b 2.6s ease-in-out infinite}@keyframes %b{0%,40%,52%,100%{transform:scaleY(1)}46%{transform:scaleY(.1)}}`; story = 'Blinks'; break;
    case 'hop': c = `${S}{animation:%h 1.6s ease-in-out infinite}@keyframes %h{0%,30%,60%,100%{transform:translateY(0)}15%,45%{transform:translateY(-2.5px)}}`; story = 'Hops twice'; break;
    case 'bounce': c = `${S}{transform-origin:12px 22px;animation:%b 2s ease-in infinite both}@keyframes %b{0%{transform:translateY(-5px) scale(1,1);opacity:0}30%{transform:translateY(0) scale(1,1);opacity:1}38%{transform:translateY(0) scale(1.06,.94)}48%,100%{transform:translateY(0) scale(1,1);opacity:1}}`; story = 'Bounces in'; break;
    case 'drop': c = `${S}{animation:%d 2s ease-out infinite both}@keyframes %d{0%{transform:translateY(-5px);opacity:0}30%{transform:translateY(0);opacity:1}38%{transform:translateY(.8px)}46%,100%{transform:translateY(0);opacity:1}}`; story = N ? `${N} drops in` : 'Drops in and settles'; break;
    case 'lift': c = `${S}{transform-origin:12px 20px;animation:%l 2s ease-in-out infinite}@keyframes %l{0%,70%,100%{transform:translateY(0) rotate(0)}30%{transform:translateY(-1.5px) rotate(-4deg)}55%{transform:translateY(0) rotate(1deg)}}`; story = 'Lifts off the page, then settles'; break;
    case 'tilt': c = `${S}{${box('b')}animation:%t 2s ease-in-out infinite}@keyframes %t{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}`; story = 'Tips and settles'; break;
    case 'tick': c = `${S}{${box()}animation:%k 2.4s steps(12) infinite}@keyframes %k{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}`; story = 'Ticks all the way around'; break;
    case 'bob': c = `${S}{transform-origin:12px 22px;animation:%m 1s ease-in-out infinite}@keyframes %m{0%,50%,100%{transform:rotate(0) translateY(0)}25%{transform:rotate(-6deg) translateY(-1px)}75%{transform:rotate(6deg) translateY(-1px)}}`; story = N ? `${N} bobs to the beat` : 'Bobs to the beat'; break;
    case 'wobble': c = `${S}{${box()}animation:%w 1.8s ease-in-out infinite}@keyframes %w{0%,60%,100%{transform:rotate(0)}10%{transform:rotate(-10deg)}20%{transform:rotate(10deg)}30%{transform:rotate(-8deg)}40%{transform:rotate(6deg)}50%{transform:rotate(-3deg)}}`; story = N ? `${N} wobbles` : 'Wobbles, then steadies'; break;
    case 'orbit': c = `${S}{${box()}animation:%o 2s ease-in-out infinite}@keyframes %o{0%{transform:rotate(0) translate(0) rotate(0)}15%{transform:rotate(0) translate(1.5px) rotate(0)}85%{transform:rotate(360deg) translate(1.5px) rotate(-360deg)}100%{transform:rotate(360deg) translate(0) rotate(-360deg)}}`; story = N ? `${N} sweeps in a circle` : 'Sweeps in a slow circle'; break;
    case 'scribble': c = `${S}{transform-origin:3px 21px;animation:%p 1.6s ease-in-out infinite}@keyframes %p{0%,60%,100%{transform:translate(0,0) rotate(0)}15%,45%{transform:translate(1.5px,-1px) rotate(-4deg)}30%{transform:translate(3px,0) rotate(0)}}`; story = 'Scribbles a line'; break;
    default: c = `${S}{stroke-dasharray:1 2;animation:%d 2.6s ease-in-out infinite both}${stag(.1)}@keyframes %d{0%{stroke-dashoffset:1.02}55%,100%{stroke-dashoffset:0}}`; story = 'Sketches itself, stroke by stroke';
  }
  return [name, story, c, true];
};
