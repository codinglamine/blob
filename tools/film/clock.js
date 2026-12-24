// A clock that only goes on when the camera says so. Everything on the page that asks for the time gets this one.
(() => {
  let now = 0, id = 1, waiting = [], timers = []; const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance) }, seen = new Map();
  performance.now = () => now; window.requestAnimationFrame = (f) => { waiting.push([id, f]); return id++; }; window.cancelAnimationFrame = (n) => { waiting = waiting.filter(([i]) => i !== n); };
  window.setTimeout = (f, ms = 0, ...a) => { timers.push({ id, at: now + Math.max(0, ms), f, a }); return id++; }; window.setInterval = (f, ms, ...a) => { timers.push({ id, at: now + ms, f, a, every: Math.max(4, ms) }); return id++; };
  window.clearTimeout = window.clearInterval = (n) => { timers = timers.filter((t) => t.id !== n); };
  let seed = 7; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // the same film every time
  window.clock = {
    seen: () => new Promise((r) => real.raf(() => real.raf(() => r()))), // the browser has really drawn it
    async to(ms) {
      for (let next; (next = timers.filter((t) => t.at <= ms).sort((a, b) => a.at - b.at)[0]); ) { now = Math.max(now, next.at); if (next.every) next.at += next.every; else timers = timers.filter((t) => t !== next); next.f(...next.a); await null; }
      now = ms; const run = waiting; waiting = []; for (const [, f] of run) f(now);
      for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.set(a, now); a.pause(); } const at = now - seen.get(a), end = a.effect.getComputedTiming().endTime; if (at >= end) { seen.delete(a); a.finish(); } else a.currentTime = at; }
      await null;
    },
  };
})();
