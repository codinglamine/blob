// Music, volume and notes. The notch does the work (it has the music, the volume and your notes already); this only
// understands what you want. The usual ways to say it are understood right here, without Claude, so they are instant and free.
// Anything said in another way goes to Claude, and it answers with a mark: {{music next}}  {{volume 30}}  {{note Buy ink}}
// What comes out: { do: 'music', to }, { do: 'volume', to | by | mute }, { do: 'note', text }.
const BEFORE = /^\W*(?:(?:hey|hi|ok|okay|yo|alright|all right)\W+)?(?:blob\W+)?(?:(?:can|could|would|will)\s+you\s+)?(?:(?:please|just|now|quickly)\s+)*/i;
const AFTER = /(?:[\s,]+(?:please|for me|now|right now|again|thanks|thank you|blob))*[\s.!?]*$/i;
const SONG = '(?:music|songs?|tracks?|tune|video|podcast|playback|spotify|album)', THE = '(?:(?:the|this|that|my|some)\\s+)?(?:current\\s+)?';
const SOUND = '(?:volume|sound|music|audio|song|it|this|that)';
const is = (s) => new RegExp(`^(?:${s})$`, 'i');
const MUSIC = [
  ['pause', is(`pause(?:\\s+${THE}(?:${SONG}|it))?|stop\\s+(?:playing\\s+)?${THE}${SONG}`)],
  ['play', is(`play|(?:play|resume|unpause|continue|restart|start)\\s+(?:playing\\s+)?${THE}${SONG}|keep\\s+playing|unpause(?:\\s+it)?`)],
  ['next', is(`(?:(?:play|go to|skip to|put on)\\s+)?(?:the\\s+)?next\\s+${SONG}|skip\\s+(?:to\\s+the\\s+next\\s+${SONG}|${THE}(?:${SONG}|one))`)],
  ['previous', is(`(?:(?:play|go to|go back to|back to|put on)\\s+)?(?:the\\s+)?(?:previous|last)\\s+${SONG}|(?:go\\s+)?back\\s+(?:a|one)\\s+${SONG}`)],
];
const TENS = { zero: 0, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, half: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, 'a hundred': 100, 'one hundred': 100, max: 100, maximum: 100, full: 100 };
const NUM = `(\\d{1,3}|${Object.keys(TENS).sort((a, b) => b.length - a.length).join('|')})\\s*(?:%|per\\s?cent)?`, numOf = (w) => (/^\d/.test(w) ? Number(w) : TENS[w.toLowerCase().replace(/\s+/g, ' ')]);
const BIT = '(a (?:little )?bit(?: more)?|a little(?: more)?|slightly|a lot|way|much|some more|more)';
const TO = is(`(?:(?:set|put|turn|change|bring|make)\\s+)?(?:the\\s+)?${SOUND}?\\s*(?:up|down)?\\s*(?:to|at)\\s+${NUM}|(?:the\\s+)?volume\\s+${NUM}`);
const UP = is(`turn\\s+(?:up\\s+(?:the\\s+)?${SOUND}|(?:the\\s+)?${SOUND}\\s+(?:back\\s+)?up)(?:\\s+${BIT})?(?:\\s+by\\s+${NUM})?|(?:the\\s+)?volume\\s+up|(?:make\\s+(?:the\\s+)?${SOUND}\\s+)?(?:${BIT}\\s+)?louder|(?:raise|increase)\\s+(?:the\\s+)?${SOUND}(?:\\s+${BIT})?(?:\\s+by\\s+${NUM})?`);
const DOWN = is(`turn\\s+(?:down\\s+(?:the\\s+)?${SOUND}|(?:the\\s+)?${SOUND}\\s+(?:back\\s+)?down)(?:\\s+${BIT})?(?:\\s+by\\s+${NUM})?|(?:the\\s+)?volume\\s+down|(?:make\\s+(?:the\\s+)?${SOUND}\\s+)?(?:${BIT}\\s+)?(?:quieter|softer)|(?:lower|decrease|reduce)\\s+(?:the\\s+)?${SOUND}(?:\\s+${BIT})?(?:\\s+by\\s+${NUM})?`);
const MUTE = is(`(un)?mute(?:\\s+(?:the\\s+|my\\s+)?(?:volume|sound|music|audio|it|pc|computer|laptop|everything))?`);
const NOTE = /^(?:(?:take|make|add|write|leave|save)(?:\s+me)?(?:\s+down)?\s+)?(?:a\s+)?(?:new\s+|quick\s+)*note(?:\s+down)?(?:\s*[:,]\s*|\s+(?:(?:that(?:\s+says)?|to\s+self|saying)\s*[:,]?\s+)?)(\S[\s\S]*)$/i;
const INTO = /^(?:add|put|save|write)\s+(\S[\s\S]*?)\s+(?:to|in|into|on)\s+(?:my|the)\s+notes$/i;
const POINTS = /^(?:this|that|it|these|those|what|how|why|of|about|on|for|with|from|in|to|your|which|says?|the\s+(?:answer|last|formula|explanation|solution|steps?|summary|result|above))\b/i; // "a note of that": what to write isn't in these words, so Claude writes it

function remote(said) {
  const text = String(said || '').trim(); if (!text || text.length > 2000) return null;
  const from = text.replace(BEFORE, ''), t = from.replace(AFTER, '').replace(/\s+/g, ' ');
  // "Note that x > 0" is how an exercise talks. So a note has to be asked for: take, make, add... or "new note", "note down".
  const n = /^(?:take|make|add|write|leave|save|a|new|quick|note\s+down|note\s*:)\b|^note:/i.test(from) && NOTE.exec(from), into = !n && INTO.exec(t), note = n ? n[1] : into ? into[1] : '';
  if (note) return POINTS.test(note) ? null : { do: 'note', text: note.trim().replace(/^[a-z]/, (c) => c.toUpperCase()) };
  if (t.length > 60) return null;
  for (const [to, how] of MUSIC) if (how.test(t)) return { do: 'music', to };
  const mute = MUTE.exec(t); if (mute) return { do: 'volume', mute: !mute[1] };
  const at = TO.exec(t); if (at && /volume|sound|music|audio|\bit\b|%|per\s?cent/i.test(t)) return { do: 'volume', to: Math.min(100, numOf(at[1] || at[2])) };
  for (const [how, way] of [[UP, 1], [DOWN, -1]]) {
    const m = how.exec(t); if (!m) continue;
    const words = m.slice(1).filter(Boolean), num = words.find((w) => /^\d/.test(w) || TENS[w.toLowerCase()] !== undefined), much = words.find((w) => w !== num) || '';
    return { do: 'volume', by: way * (num ? Math.min(100, numOf(num)) : /bit|little|slightly/i.test(much) ? 5 : /lot|way|much/i.test(much) ? 25 : 10) };
  }
  return null;
}

// The marks in an answer of Claude's.
function remotesIn(text) {
  const out = [];
  for (const m of text.matchAll(/\{\{\s*(music|volume|note)\s+([^}]+?)\s*\}\}/gi)) {
    const what = m[1].toLowerCase(), v = m[2].trim(), w = v.toLowerCase();
    if (what === 'note') out.push({ do: 'note', text: v.slice(0, 8000) });
    else if (what === 'music') { if (['play', 'pause', 'next', 'previous'].includes(w)) out.push({ do: 'music', to: w }); }
    else if (w === 'mute' || w === 'unmute') out.push({ do: 'volume', mute: w === 'mute' });
    else if (/^[+-]?\d{1,3}%?$/.test(w)) { const x = Math.max(-100, Math.min(100, parseInt(w, 10))); out.push({ do: 'volume', ...(/^[+-]/.test(w) ? { by: x } : { to: x }) }); }
  }
  return out.slice(0, 6);
}
// Why it didn't work, in its own words. null: the notch isn't there.
const sorry = (what, r, known = true) => (!r ? (known ? 'The notch isn’t running, and it does that for me.' : 'That’s something I can’t do on this PC.') : r.error === 'nothing' ? 'Nothing is open that can play.' : what.do === 'note' ? 'That note could not be saved.' : what.do === 'music' ? 'The music didn’t listen.' : 'The volume didn’t change.');
module.exports = { remote, remotesIn, sorry, BEFORE, AFTER };
