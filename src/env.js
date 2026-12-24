// What the programs Blob starts get to see, and which Python it uses.
const fs = require('fs'), path = require('path');
const NEST = /^(CLAUDECODE|CLAUDE_CODE_(ENTRYPOINT|SSE_PORT|SESSION.*)|ELECTRON_RUN_AS_NODE)$/; // left over when Blob was itself started from a Claude Code
const KEYS = /^(ANTHROPIC_.*|CLAUDE_CODE_OAUTH.*)$/;
// For Claude Code. How it signs in is up to Claude Code and you: your plan, or an API key. With "Only my Claude plan" on in the
// settings, a key that is set on this PC is left out, so that nothing can cost extra.
function forClaude(more, plan) {
  const env = { ...process.env, ...more };
  for (const k of Object.keys(env)) if (NEST.test(k) || (plan && KEYS.test(k))) delete env[k];
  return env;
}
// "Set up talking" makes a Python of its own in %APPDATA%\Blob\python. Without that: the one on this PC.
function python() { const own = path.join(process.env.APPDATA || '', 'Blob', 'python', 'Scripts', 'python.exe'); return process.env.APPDATA && fs.existsSync(own) ? own : 'python'; }
module.exports = { forClaude, python };
