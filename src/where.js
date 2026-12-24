// "Go to the top left." Understood right here, without Claude, so it leaves at once. Strict on purpose: "go over this
// exercise with me" and "go to the next question" are questions, not places.
const { inside } = require('./places');

const START = /^\W*(?:(?:hey|hi|ok|okay|yo)\W+)?(?:blob\W+)?(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+|just\s+|now\s+)*(go|move|come|get|jump|hop|fly|walk|run|slide|flop|fall|roll|tumble|climb|scoot|sit|stand|stay|crawl|swim|float|drop|head|run away|scram)\b(.*)$/i;
const SMALL = new Set('back over away on out off there please now for me to the in into at of by near next with yourself your my this that screen side sides corner edge part all way just right a an bit little and then again or so far from'.split(' '));
const PLACE = new Set('top bottom left right up down middle center centre corner here me home mouse pointer cursor other side screen monitor display way higher lower upper'.split(' '));
const THING = /\b(?:button|icon|tab|window|box|bar|menu|link|picture|image|photo|video|title|search|logo|folder|file|taskbar|clock|field|sidebar|toolbar|address|word|text|heading|chart|table|map)\b/i;

// { at, back } somewhere to go; { thing } something on the screen that has to be looked for; null: it isn't about that.
// about: at (where it is), before (where it was), pointer, home, r, area, others (the free parts of the other screens)
function where(text, about) {
  const m = START.exec(String(text).replace(/[’']s\b/g, '').trim()); if (!m) return null;
  const rest = m[2].toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').trim(), words = rest.split(/\s+/).filter(Boolean), has = (...w) => w.some((x) => words.includes(x));
  const { at, before, pointer, home, r, area, others = [] } = about, verb = m[1].toLowerCase(), to = (p) => ({ to: inside(p, r, area) });
  const known = words.every((w) => SMALL.has(w) || PLACE.has(w));
  if (!known) return THING.test(rest) && /^(?:over |right |back )?(?:to|next to|near|by|beside|on|onto|under|below|above)\b/.test(rest) && words.length < 12 ? { thing: rest } : null;
  if ((has('away') || /\bout of (?:the|my) way\b/.test(rest) || verb === 'scram' || verb === 'run away') && !has('top', 'bottom', 'left', 'right')) return to({ x: pointer.x > area.x + area.width / 2 ? -1e9 : 1e9, y: pointer.y > area.y + area.height / 2 ? -1e9 : 1e9 });
  if (/\bother (?:screen|monitor|display)\b/.test(rest)) { const o = others[0]; return o ? { to: inside({ x: o.x + ((at.x - area.x) / area.width) * o.width, y: o.y + ((at.y - area.y) / area.height) * o.height }, r, o) } : { sorry: 'I only see one screen.' }; }
  if (/\bother (?:side|corner|edge)\b/.test(rest)) return to({ x: area.x * 2 + area.width - at.x, y: /corner/.test(rest) ? area.y * 2 + area.height - at.y : at.y });
  if (has('home')) return to(home);
  const up = has('top', 'up', 'upper', 'higher'), down = has('bottom', 'down', 'lower') || (['fall', 'drop'].includes(verb) && !has('top', 'up')), left = has('left'), right = /\bright\b(?! (?:there|here|now|to|next|over|in|at|by|on))/.test(rest), mid = has('middle', 'center', 'centre');
  if (up || down || left || right || mid) {
    const some = has('bit', 'little') || has('higher', 'lower'), step = 150;
    if (some && !mid) return to({ x: at.x + (left ? -step : right ? step : 0), y: at.y + (up ? -step : down ? step : 0) });
    const x = left ? -1e9 : right ? 1e9 : mid ? area.x + area.width / 2 : at.x, y = up ? -1e9 : down ? 1e9 : mid && !(left || right) ? area.y + area.height / 2 : mid ? area.y + area.height / 2 : at.y;
    return to({ x, y });
  }
  if (has('here', 'me', 'mouse', 'pointer', 'cursor') && (verb !== 'get' || has('here'))) return { ...to({ x: pointer.x + (pointer.x > area.x + area.width / 2 ? -1 : 1) * (r + 26), y: pointer.y + r * 0.4 }), here: true };
  if (verb === 'go' && has('back') && words.length < 4 && before) return to(before);
  return null;
}

module.exports = { where };
