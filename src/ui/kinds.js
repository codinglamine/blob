// What a card is about: the flat icon and the colour that go with it. Only words are looked at, in English and French, and which account
// it is for. Also the round face with a letter for somebody in your mail, and the ring that shows how much of something is done.
const KINDS = [ // the first that fits
  ['mail', 'blue', /\b(?:e?-?mails?|gmail|inbox|repl(?:y|ies)|newsletters?|courriels?|repond(?:re|s)?|reponse|boite de reception)\b/],
  ['trip', 'orange', /\b(?:trip|travel\w*|flights?|hotels?|trains?|holidays?|vacation|suitcase|pack(?:ing)?|voyages?|vols?|vacances|bagages?)\b/],
  ['calendar', 'red', /\b(?:calendars?|agenda|meetings?|appointments?|events?|schedules?|overlaps?|reschedul\w*|lessons?|dentist|doctor|birthdays?|(?:mon|tues|wednes|thurs|fri|satur|sun)day|calendrier|rendez-?vous|reunions?|cours|horaires?|(?:lun|mar|mercre|jeu|vendre|same)di|dimanche)\b/],
  ['todo', 'green', /\b(?:to-?\s?dos?|todoist|tasks?|remind\w*|check-?lists?|taches?|rappels?)\b/],
  ['file', 'red', /\b(?:pdfs?|reports?|documents?|docs?|slides?|deck|presentations?|rapports?|diaporama)\b/],
  ['files', 'yellow', /\b(?:files?|folders?|downloads?|desktop|photos?|drive|fichiers?|dossiers?|telechargements?|bureau)\b/],
  ['learn', 'purple', /\b(?:stud(?:y|ies|ying)|chapters?|books?|exams?|tests?|quiz|homework|biology|physics|maths?|chemistry|history|flash-?cards?|revision|exercises?|chapitres?|livres?|examens?|devoirs|biologie|physique|chimie|histoire|exercices?)\b/],
  ['map', 'green', /\b(?:maps?|places?|restaurants?|cafes?|near(?:by)?|museums?|address(?:es)?|cartes?|lieux|musees?|adresses?)\b/],
  ['shop', 'pink', /\b(?:buy|shop\w*|prices?|cheap\w*|orders?|deals?|euros?|products?|microphones?|headphones?|laptops?|gifts?|acheter|prix|commandes?|cadeaux?)\b/],
  ['write', 'yellow', /\b(?:writ\w*|drafts?|notes?|essays?|summar\w*|letters?|translat\w*|ecri\w*|brouillons?|resum\w*|lettres?|tradui\w*)\b/],
  ['sun', 'yellow', /\b(?:brief|weather|today|morning|day|meteo|matin|aujourd)\b/],
];
const plainly = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// name first, then what it says about itself: "Reply to Nora | about Saturday" is a mail and no calendar.
function kindOf(...texts) { for (const t of texts.map(plainly)) { const k = t && KINDS.find(([, , re]) => re.test(t)); if (k) return { icon: k[0], tint: k[1] }; } return { icon: 'search', tint: 'purple' }; }
const FACES = ['blue', 'pink', 'green', 'purple', 'orange', 'teal', 'red'];
function faceOf(name) { const n = String(name || '').replace(/["'<>]/g, '').trim(), letter = (/\p{L}/u.exec(n) || ['?'])[0].toUpperCase(); let h = 7; for (const c of n.toLowerCase()) h = (h * 31 + c.codePointAt(0)) >>> 0; return { letter, tint: FACES[h % FACES.length] }; }
if (typeof document !== 'undefined') {
  const svg = (inner, box = 24) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', `0 0 ${box} ${box}`); s.setAttribute('aria-hidden', 'true'); s.innerHTML = inner; return s; };
  const chip = (cls, tint) => { const e = document.createElement('i'); e.className = cls; e.setAttribute('aria-hidden', 'true'); if (tint) e.dataset.tint = tint; return e; };
  globalThis.tileOf = (icon) => { const e = chip('tile'); e.append(iconOf(icon)); return e; };
  globalThis.faceFor = (name) => { const f = faceOf(name), e = chip('face', f.tint); e.textContent = f.letter; return e; };
  // How much is done, as a ring with the number in it. set(done, all) moves it.
  globalThis.ringOf = () => { const e = chip('ring'), s = svg('<circle cx="24" cy="24" r="20"/><circle class="in_" cx="24" cy="24" r="20" pathLength="1"/>', 48), n = document.createElement('b'); e.removeAttribute('aria-hidden'); e.setAttribute('role', 'progressbar'); e.append(s, n); e.set = (done, all) => { e.style.setProperty('--part', all ? done / all : 0); n.textContent = all ? `${done}/${all}` : '0'; e.setAttribute('aria-valuenow', done); e.setAttribute('aria-valuemax', all); e.classList.toggle('full', !!all && done >= all); }; return e; };
}
if (typeof module !== 'undefined') module.exports = { kindOf, faceOf, KINDS };
