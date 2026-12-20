// Hook PostToolUse (Edit|Write): confere a sintaxe do arquivo editado.
// .js/.cjs/.mjs -> node --check; .json -> JSON.parse.
// Erro: sai com código 2 e a mensagem vai para o Claude corrigir.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

let raw = '';
process.stdin.on('data', c => (raw += c));
process.stdin.on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { process.exit(0); }
  const file = input?.tool_response?.filePath || input?.tool_input?.file_path;
  if (!file || !fs.existsSync(file)) process.exit(0);

  if (/\.(c|m)?js$/i.test(file)) {
    const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (r.status !== 0) {
      process.stderr.write(`Erro de sintaxe em ${file}:\n${r.stderr || r.stdout}`);
      process.exit(2);
    }
  } else if (/\.json$/i.test(file)) {
    try {
      JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
    } catch (e) {
      process.stderr.write(`JSON inválido em ${file}: ${e.message}\n`);
      process.exit(2);
    }
  }
  process.exit(0);
});
