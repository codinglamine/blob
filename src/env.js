// What the programs Blob starts get to see, and which Python it uses.
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const NEST = /^(CLAUDECODE|CLAUDE_CODE_(ENTRYPOINT|SSE_PORT|SESSION.*)|ELECTRON_RUN_AS_NODE)$/; // left over when Blob was itself started from a Claude Code
const KEYS = /^(ANTHROPIC_.*|CLAUDE_CODE_OAUTH.*)$/;
// For Claude Code. How it signs in is up to Claude Code and you: your plan, or an API key. With "Only my Claude plan" on in the
// settings, a key that is set on this PC is left out, so that nothing can cost extra.
function forClaude(more, plan) {
  const env = { ...process.env, ...more };
  for (const k of Object.keys(env)) if (NEST.test(k) || (plan && KEYS.test(k))) delete env[k];
  return env;
}
// The setup (setup.js) makes a Python of its own in %APPDATA%\Blob\python. Without that: the one on this PC.
function python() { const own = path.join(process.env.APPDATA || '', 'Blob', 'python', 'Scripts', 'python.exe'); return process.env.APPDATA && fs.existsSync(own) ? own : 'python'; }
// Windows takes no more than 32,767 letters in the line that starts a program, and what Blob tells Claude about itself is longer
// than that. So it stands in a file, and the line only says which file.
const PAPER = path.join(os.tmpdir(), 'blob-says'); let swept = false;
function onPaper(text) {
  fs.mkdirSync(PAPER, { recursive: true });
  if (!swept) { swept = true; for (const f of fs.readdirSync(PAPER)) try { const at = path.join(PAPER, f); if (Date.now() - fs.statSync(at).mtimeMs > 864e5) fs.unlinkSync(at); } catch {} } // yesterday's
  const at = path.join(PAPER, `${crypto.createHash('sha1').update(text).digest('hex').slice(0, 12)}.md`); fs.writeFileSync(at, text); return at;
}
// Why a program did not start, in words. Only when it isn't there is it "not installed".
const notStarted = (e) => (!e || /ENOENT/.test(e.code || e.message) ? 'Claude Code isn’t installed on this PC. The setup window gets it for you. Then ask again.' : `Claude Code didn’t start (${e.code || e.message}). Try again, and if it stays like this, restart Blob.`);

module.exports = { onPaper, notStarted, forClaude, python };
