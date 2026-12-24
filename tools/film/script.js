// What happens when. The scroll goes from place to place; the rest of the page follows by itself, as it does for a visitor.
(() => {
  const FAST = 0.84, S = blobSite, $ = (q) => document.querySelector(q), sounds = [], say = (what, how = 1) => sounds.push([performance.now() / 1000, what, how]);
  // [from, to, scene, place in it, how it goes there]
  const WAY = [
    [0, 1.75, 'hero', 0], [1.75, 2.75, 'lap', 0.03], [3.0, 4.5, 'lap', 0.6], [5.6, 6.45, 'lap', 0.97], [7.0, 7.7, 'hints', 0.03], [7.7, 10.5, 'hints', 0.9, 'even'],
    [11.0, 11.8, 'draw', 0.09], [11.8, 13.6, 'draw', 0.58, 'even'], [13.8, 14.6, 'draw', 0.86], [15.4, 16.2, 'stairs', 0.09], [16.2, 18.7, 'stairs', 0.92, 'even'], [19.1, 19.9, 'apart', 0.1], [19.9, 22.6, 'apart', 0.9, 'even'],
    [22.8, 23.6, 'mail', 0.1], [23.6, 24.9, 'mail', 0.66, 'even'], [26.5, 27.3, 'dress', 0.3], [30.0, 30.9, 'end', 0.95],
  ], LONG = 35.4 * FAST;
  const at = ([, , name, p]) => { const s = S.scenes.find((x) => x.name === name); return s.top + p * s.room; }, soft = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
  const scroll = (t) => { let y = 0; for (const w of WAY) { if (t < w[0]) break; const k = Math.min(1, (t - w[0]) / (w[1] - w[0])); y += (at(w) - y) * (w[4] ? k : soft(k)); if (k < 1) break; } return y; };
  // The pointer: [when it starts, when it is there, what it goes to, does it press]
  const hand = document.createElement('div'); hand.id = 'hand'; hand.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 2.500 19.500 14l-6.600.700 3.700 6.700-3 1.600-3.600-6.800L5 20.500Z" fill="#0c0c0e" stroke="#fff" stroke-width="1.600" stroke-linejoin="round"/></svg>'; document.body.append(hand);
  const box = (q) => { const r = (q === 'him' ? S.face.el : $(q)).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const HAND = [[4.7, 5.2, 'him', 1], [24.7, 25.3, '.yes', 1], [27.4, 27.7, '.colors button:nth-of-type(4)', 1], [27.95, 28.15, '.wears button:nth-of-type(4)', 1], [28.4, 28.6, '.colors button:nth-of-type(3)', 1], [28.75, 28.95, '.wears button:nth-of-type(3)', 1], [29.15, 29.35, '.colors button:nth-of-type(1)', 1], [29.5, 29.7, '.wears button:nth-of-type(2)', 1], [32.7, 33.2, 'him', 1]];
  let here = null, start = null, did = -1, msgs = 0, last = -1, rimmed = 0;
  addEventListener('lands', (e) => say('land', e.detail));
  const acts = [[1.25, () => S.acts.do('wink')], [6.55, () => S.face.joy(0.8)], [29.95, () => S.face.joy(1.1)], [31.6, () => say('sleep')]], done = new Set();
  window.film = {
    async step(real) {
      const t = real / FAST; // written a little slower than it is shown
      const y = scroll(t); scrollTo(0, y); if (y !== last) dispatchEvent(new Event('scroll')); 
      acts.forEach(([when, f], i) => { if (t >= when && !done.has(i)) { done.add(i); f(); } });
      let shown = 0; HAND.forEach(([a, b, q, press], i) => {
        if (t < a || (HAND[i + 1] && t >= HAND[i + 1][0])) return; const goal = box(q); if (did !== i && start?.[0] !== i) start = [i, here && t - a < 0.5 && i && a - HAND[i - 1][1] < 1 ? here : [innerWidth * 0.86, innerHeight + 40]];
        const k = Math.min(1, (t - a) / (b - a)), e = 1 - (1 - k) ** 3; here = [start[1][0] + (goal[0] - start[1][0]) * e, start[1][1] + (goal[1] - start[1][1]) * e]; const away = Math.max(0, t - b - 0.5), next = HAND[i + 1] && HAND[i + 1][0] - b < 1; shown = next ? 1 : Math.max(0, 1 - away * 4);
        if (press && k === 1 && did !== i) { did = i; say('click'); if (q === 'him' && t > 32) { $('.wake').click(); say('sent'); } else if (q === 'him') { S.face.joy(0.7, 600); } else { $(q).click(); say(q === '.yes' ? 'sent' : 'pop'); } } hand.style.transform = `translate(${here[0] - 6}px, ${here[1] - 3}px) scale(${1 - 0.16 * Math.max(0, 1 - Math.abs(t - b) * 9)})`;
      }); hand.style.opacity = shown;
      const n = document.querySelectorAll('.msg.on').length; if (n > msgs) say(n % 2 ? 'mine' : 'pop'); msgs = n;
      const v = Math.abs(y - last) * 60; if (last >= 0 && v > innerHeight * 1.6 && t - rimmed > 0.9) { rimmed = t; say('pour'); } last = y;
      await clock.to(real * 1000); await clock.seen(); return 0;
    },
    // The same drops as in the app, put on one long track.
    async sound() {
      const c = new OfflineAudioContext(2, Math.ceil(LONG * 48000), 48000), out = c.createGain(); out.gain.value = 2.6; const room = c.createDynamicsCompressor(); out.connect(room).connect(c.destination);
      const drop = (at, { from = 420, up = 1.9, loud = 0.06, long = 0.13 } = {}) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(from * up, at + long * 0.6); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, at + long); o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.02); };
      const pour = (at) => { const len = 0.55, b = c.createBuffer(1, len * 48000, 48000), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l += (Math.random() * 2 - 1 - l) * 0.05; d[i] = l * Math.sin((Math.PI * i) / d.length) ** 2; } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(300, at); f.frequency.exponentialRampToValueAtTime(1500, at + 0.3); g.gain.value = 0.36; s.connect(f).connect(g).connect(out); s.start(at); };
      let step = 0; const stairs = [392, 349, 330, 294, 262];
      for (const [t, what, how] of sounds) { const at = Math.max(0, t);
        if (what === 'land') { const on = t > 16 * FAST && t < 18.9 * FAST; drop(at, { from: on ? stairs[step++ % 5] : 190 + 60 * (1 - how), up: 1.55, loud: 0.1 + 0.07 * how, long: 0.2 }); }
        else if (what === 'pour') pour(at); else if (what === 'click') drop(at, { from: 1500, up: 0.7, loud: 0.022, long: 0.035 }); else if (what === 'mine') drop(at, { from: 520, up: 1.25, loud: 0.045, long: 0.08 }); else if (what === 'pop') drop(at + 0.02, { from: 700, up: 1.5, loud: 0.055, long: 0.09 });
        else if (what === 'sent') { drop(at + 0.03, { from: 440 }); drop(at + 0.11, { from: 660 }); drop(at + 0.19, { from: 880, loud: 0.05 }); } else if (what === 'sleep') { drop(at, { from: 330, up: 0.7, loud: 0.05, long: 0.3 }); drop(at + 0.24, { from: 247, up: 0.7, loud: 0.045, long: 0.42 }); } }
      const b = await c.startRendering(), n = b.length, L = b.getChannelData(0), v = new DataView(new ArrayBuffer(44 + n * 4)), txt = (o, s) => [...s].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
      txt(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); txt(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 48000, true); v.setUint32(28, 192000, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); txt(36, 'data'); v.setUint32(40, n * 4, true);
      for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, L[i])) * 32767; v.setInt16(44 + i * 4, x, true); v.setInt16(46 + i * 4, x, true); } let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
    },
  };
  return LONG;
})();
