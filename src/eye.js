// Looking at your screen. Only called for a question that asks for it. The blob and its panel leave themselves out of the
// picture, and the picture goes straight into the question: it is never written to disk.
const { bare } = require('./french');
const { desktopCapturer, screen } = require('electron');

const LONG = 1920; // the longer side, in dots: enough to read small print, and no more than Claude looks at
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// part: only this box of it (in the screen's own dots), as sharp as the screen is.
// long: the longer side of the picture, when it matters how big it is.
async function look(display, own, part, long = LONG) {
  const { width, height } = display.size, k = part ? display.scaleFactor : Math.min(display.scaleFactor, long / Math.max(width, height));
  for (const w of own) w.setContentProtection(true); // "leave this window out of pictures", without hiding it
  try {
    await wait(90);
    const all = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(width * k), height: Math.round(height * k) } });
    const source = all.find((s) => s.display_id === String(display.id)) || all[screen.getAllDisplays().findIndex((d) => d.id === display.id)] || all[0];
    if (!source || source.thumbnail.isEmpty()) throw new Error('The screen could not be read.');
    let pic = source.thumbnail;
    if (part) {
      const all_ = pic.getSize(), kx = all_.width / width, ky = all_.height / height, x = Math.round(part.x * kx), y = Math.round(part.y * ky);
      pic = pic.crop({ x, y, width: Math.min(all_.width - x, Math.round(part.width * kx)), height: Math.min(all_.height - y, Math.round(part.height * ky)) });
      const { width: w, height: h } = pic.getSize(); if (Math.max(w, h) > LONG) pic = pic.resize(w > h ? { width: LONG, quality: 'best' } : { height: LONG, quality: 'best' });
    }
    return { source: part ? '' : source.id, size: pic.getSize(), type: 'image/jpeg', data: pic.toJPEG(84).toString('base64'), thumb: 'data:image/jpeg;base64,' + pic.resize({ width: 320, quality: 'good' }).toJPEG(72).toString('base64') };
  } finally { for (const w of own) if (!w.isDestroyed()) w.setContentProtection(false); }
}

// "What's on my screen?", "look at this": saying it is asking for it. "How do I clean my screen" is not.
const MEANT = /\b(on|at|from)\s+(my|the|this)\s+screen\b|\b(see|read|check|explain|describe|use|view|scan)\s+(my|the|this)\s+screen\b|\bwhat (i[’']?m|i am|am i) (looking at|seeing|working on)\b|\blook at (this|that|what i)\b|\bwhere (do|should|can) i (click|tap|press)\b|\b(which|what) (button|icon|tab|link|option)\b.*\b(click|press|tap)\b|^\W*(can you |please )?point (at|to|out)\b|^\W*(?:can you |could you |please )*(?:circle|highlight|underline) (?:the|that|this|these|those|every|all|what|where|which|my)\b|\bshow me (?:where|which)\b|\bwhere([’']s| is) (the|that|my) .*\b(button|icon|tab|menu|link|setting|option|window)s?\b/i;
const VU = /\b(?:sur|regarde|lis|explique|decris|verifie)(?:-moi)?\s+(?:mon|l'|cet)\s*ecran\b|\bregarde\s+(?:ca|ici|cette|ce que)\b|\bce que je (?:regarde|vois)\b|\bou\s+(?:est-ce que\s+)?(?:je|dois-je|il faut)\s+(?:dois\s+|peux\s+)?(?:cliquer?|appuyer?)\b|\bou\s+(?:est|se trouve)\s+(?:le|la|l'|mon|ma)\s*(?:bouton|icone|onglet|menu|lien|reglage|option|fenetre)\b|\bquel(?:le)?\s+(?:bouton|icone|onglet|lien|option)\b.*\b(?:clique|appu)|\bmontre-moi ou\b|^\W*(?:tu peux |peux-tu |est-ce que tu peux )?(?:entoure|souligne|surligne)r?\s+(?:le|la|les|l'|ce|cette|ces|tout|mon|ma|mes)\b/;
const means = (text) => MEANT.test(text) || VU.test(bare(text));

module.exports = { look, means };
