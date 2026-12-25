// The setup of a new PC (src/setup.js does the work). One thing at a time: what it is, where it comes from, and a button.
const $ = (id) => document.getElementById(id), body = document.body, ORDER = ['claude', 'sign', 'talk'];
const SAYS = {
  claude: ['Get Claude Code', 'Blob thinks with it. It comes from claude.ai, and you need your own Claude account, Pro or higher.', 'Install it'],
  sign: ['Sign in to Claude', 'Your browser opens. Sign in there with your own account, and come back here.', 'Open the browser'],
  talk: ['Give him ears', 'Then you can talk to him. It gets about 800 MB from github.com and pypi.org, and Python when you don’t have it. What you say stays on this PC.', 'Download'],
  done: ['He’s ready', 'Click him to ask something. Right-click him for the menu.', 'Start'],
};
const BUSY = { claude: 'Installing Claude Code', sign: 'Sign in to Claude', talk: 'Getting his ears' };
let face = null, was = '';
const bow = (a, b, c, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]); }); // a bent line, from a to c
$('arrow').innerHTML = [bow([4, 52], [14, 8], [76, 25]), bow([62, 9], [71, 15], [76, 25]), bow([76, 25], [66, 27], [58, 35])].map((l) => `<path d="${pen(l, 4)}"/>`).join('');
$('go').onclick = () => app.send(was === 'done' ? 'close' : 'go'); $('later').onclick = () => app.send($('later').dataset.what); $('close').onclick = () => app.send('close');
addEventListener('keydown', (e) => { if (e.key === 'Escape') app.send('close'); });

app.on('setup', (s) => {
  document.documentElement.dataset.scheme = s.dark ? 'dark' : 'light'; const at = SAYS[s.at] ? s.at : 'done', [title, words, act] = SAYS[at];
  if (!face) { face = liveBlob($('him'), s.look, 88); setTimeout(() => face.blink(), 900); setInterval(() => { if (!document.hidden) face.blink(); }, 4100); }
  if (at !== was) { if (was) { face.mouth('joy', 1100); face.hop(); } was = at; }
  $('title').textContent = s.busy ? BUSY[at] : title; $('words').textContent = words; $('go').textContent = s.bad ? 'Try again' : act; $('go').hidden = s.busy;
  $('later').hidden = at === 'done'; $('later').textContent = s.busy ? 'Stop' : 'Not now'; $('later').dataset.what = s.busy ? 'stop' : 'later';
  $('bar').hidden = !s.busy; $('bar').classList.toggle('on', s.busy && s.part === null); $('bar').firstChild.style.width = s.part === null ? '' : `${Math.round(s.part * 100)}%`; if (s.part === null) $('bar').removeAttribute('aria-valuenow'); else $('bar').setAttribute('aria-valuenow', Math.round(s.part * 100));
  $('note').textContent = s.bad || s.note; $('note').classList.toggle('bad', !!s.bad); $('arrow').style.visibility = at === 'done' ? 'visible' : 'hidden';
  for (const li of $('steps').children) { const i = ORDER.indexOf(li.dataset.at), now = at === 'done' ? 3 : ORDER.indexOf(at); li.className = i < now ? 'had' : i === now ? 'now' : ''; if (i === now) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }
});
app.on('open', () => { body.classList.remove('out', 'in'); void body.offsetWidth; body.classList.add('in'); });
app.on('leave', () => { body.classList.remove('in'); body.classList.add('out'); });
app.send('ready');
