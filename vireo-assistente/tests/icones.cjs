// Só Node: node tests/icones.cjs
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const styles = [];
global.document = { createElement: () => ({}), head: { append: e => styles.push(e.textContent) } };
global.fetch = async url => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(url, 'utf8')) });

(async () => {
  const { icone } = await import('../icones.js');
  const data = require('../icones.json'), names = Object.keys(data.icons);
  for (const n of names) assert.match(await icone(n), /^<svg class="a-/, n);
  assert.strictEqual(styles.length, names.length);
  for (const css of styles) assert.ok(!/@[ >]|%[a-z]|undefined|NaN/.test(css), css);
  await icone('bell');
  assert.strictEqual(styles.length, names.length, 'CSS repetido');
  assert.strictEqual(await icone('nao-existe'), '');
  assert.strictEqual(await icone('constructor'), '');
  console.log(`ok: ${names.length} ícones`);
})().catch(e => { console.error(e); process.exit(1); });
