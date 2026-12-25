// The other programs on this PC that work together with Blob: the notch and Ridge. Each has a small private line, a named
// pipe: it never touches the network, and only programs under your own account can write to it. One line of JSON says one thing.
const net = require('net');
const LONG = 16000;

// Blob's own door. The notch says {do: "open"} when you press the Copilot key (with view: "past", from Ridge, your earlier chats; with view: "crew", its agents, which the notch can also stop: {do: "crew-stop", id}), and {do: "ask", text, spoken} for a question you
// typed or said there. Ridge says {do: "talk", about: "brief"} from your morning brief, or "easel". Anything else is ignored.
function door(name, on) {
  const server = net.createServer((c) => {
    let all = ''; c.setEncoding('utf8'); c.on('error', () => {}); c.setTimeout(5000, () => c.destroy());
    c.on('data', (t) => {
      all += t; if (all.length > LONG) return c.destroy();
      for (let n = all.indexOf('\n'); n >= 0; n = all.indexOf('\n')) {
        let m = null; try { m = JSON.parse(all.slice(0, n)); } catch {} all = all.slice(n + 1);
        if (!m || typeof m !== 'object') continue;
        if (m.do === 'talk') on.talk(m); else if (m.do === 'open') on.open(m); else if (m.do === 'crew-stop' && on.stop && typeof m.id === 'string') on.stop(m.id.slice(0, 40)); else if (m.do === 'ask' && typeof m.text === 'string' && m.text.trim()) on.ask(m.text.trim().slice(0, 4000), m.spoken === true);
      }
    });
  });
  server.on('error', () => {}); server.listen('\\\\.\\pipe\\' + name); return server;
}

// A line to one of the others. ask() says something and gives the answer, or null when nobody is there: that is known at once,
// so nothing ever waits for a program that isn't running. on: what it says by itself, for as long as the line is open.
class Line {
  constructor(name, { on = () => {}, gone = () => {} } = {}) { Object.assign(this, { name, on, gone }); this.wait = []; }
  open() {
    if (this.link) return this.link;
    let all = ''; const c = net.connect('\\\\.\\pipe\\' + this.name); this.link = c; c.setEncoding('utf8');
    c.on('data', (t) => { all += t; for (let n = all.indexOf('\n'); n >= 0; n = all.indexOf('\n')) { let m = null; try { m = JSON.parse(all.slice(0, n)); } catch {} all = all.slice(n + 1); if (!m) continue; if (m.by === 'itself') this.on(m); else { const w = this.wait.shift(); if (w) w(m); } } if (all.length > 600000) c.destroy(); }); // a whole board fits
    c.on('error', () => {}); c.on('close', () => { if (this.link === c) { this.link = null; for (const w of this.wait.splice(0)) w(null); this.gone(); } });
    return c;
  }
  ask(what, ms = 900) {
    if (!this.name) return Promise.resolve(null);
    return new Promise((done) => {
      const c = this.open(), t = setTimeout(() => { c.destroy(); done(null); }, ms);
      this.wait.push((m) => { clearTimeout(t); done(m); }); c.write(JSON.stringify(what) + '\n');
    });
  }
  close() { if (this.link) this.link.destroy(); }
}
module.exports = { door, Line };
