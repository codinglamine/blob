// French. Claude, the ears and the voice know it already; this is for the things Blob understands by himself, without Claude.
// Two ideas keep it small. The accents go first ("arrête" is read as "arrete"), so that one plain pattern is enough. And a short
// command is not understood a second time in French: it is turned into the English one ("va en haut à gauche" is "go to the top
// left"), and where.js and remote.js do what they always did.
const bare = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, "'").replace(/œ/g, 'oe').toLowerCase();
const both = (en, fr) => ({ test: (t) => en.test(t) || fr.test(bare(t)) }); // one question, asked in two languages

// Which language is this? The little words give it away. Is there nothing to go by ("42.", "Exactly"), then it is the one from before.
const FR = new Set('le la les un une des du et est sont suis es que qui quoi dont je tu il elle nous vous ils elles mon ma mes ton ta tes son sa ses ce cette ces pour dans sur avec sans pas ne mais ou donc alors comment pourquoi quand combien quel quelle oui ouais merci demain hier moi toi lui leur ca cela ceci peux peut veux fait fais faire dis montre explique aide regarde mets donne cherche tres aussi encore bien bonjour salut voici voila parce chez vers rien tout tous toute faut dois as ai avoir etre j qu aujourd hui soir matin'.split(' '));
const EN = new Set('the is are was were be been i you he she we they it its my your his her our their this that these those what which who how why when where of to and but or so for with from not do does did can could would will should have has had yes please thanks thank tomorrow yesterday today show explain help look make give find very also more some any there here because if then about just know want need get let'.split(' '));
function langOf(text, before = 'en') {
  const t = String(text || ''), w = bare(t).match(/[a-z]+/g) || []; let n = 0;
  for (const x of w) n += (FR.has(x) ? 1 : 0) - (EN.has(x) ? 1 : 0);
  n += (t.match(/[éèêëàâçîïôûùœ]/gi) || []).length * 0.7 + (t.match(/\b(?:[cdjlnmst]|qu)['’](?=[aeiouyhéèêâî])/gi) || []).length * 0.7;
  return n > 0.6 ? 'fr' : n < -0.6 ? 'en' : before;
}

const BEFORE = /^\W*(?:(?:he|hey|eh|salut|dis|ok|d'accord|coucou|bon|alors|allez|maintenant)\W+)*(?:blob\W+)?(?:s'il te plait\W+)?(?:(?:est-ce que\s+)?(?:tu\s+(?:peux|pourrais|veux bien)|peux-tu|pourrais-tu)\s+)?/;
const AFTER = /(?:[\s,]+(?:s'il te plait|stp|merci|maintenant|tout de suite|pour moi|vite|blob))*[\s.!?]*$/;
const TENS = { zero: 0, dix: 10, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, 'soixante-dix': 70, 'quatre-vingts': 80, 'quatre-vingt': 80, 'quatre-vingt-dix': 90, cent: 100, 'la moitie': 50, moitie: 50, fond: 100, 'maximum': 100 };
const NUM = `(\\d{1,3}|${Object.keys(TENS).sort((a, b) => b.length - a.length).join('|')})\\s*(?:%|pour\\s?cents?)?`, numOf = (w) => (/^\d/.test(w) ? Number(w) : TENS[w]);
const SONG = '(?:musique|chanson|morceau|titre|piste|video|podcast|album)', A = '(?:(?:la|le|ma|mon|cette|ce|de la|une|un)\\s+)?', LOUD = "(?:volume|son|musique)", BIT = '(encore un peu|un tout petit peu|un petit peu|un peu|beaucoup|encore)';
const is = (s) => new RegExp(`^(?:${s})$`);
const MUSIC = [
  ['pause the music', is(`pause|(?:mets|mettre|met)\\s+(?:${A}${SONG}\\s+)?(?:en|sur)\\s+pause|(?:arrete|arreter|stoppe|coupe|couper|eteins|eteindre)\\s+${A}${SONG}`)],
  ['previous song', is(`(?:(?:mets|remets|passe|joue|reviens|va)\\s+(?:a\\s+)?)?${A}${SONG}\\s+(?:precedente?|d'avant)`)],
  ['next song', is(`(?:(?:mets|passe|joue|va|passer)\\s+(?:a\\s+)?)?${A}${SONG}\\s+(?:suivante?|d'apres)|(?:passe|saute|passer|sauter)\\s+${A}${SONG}`)],
  ['play the music', is(`(?:remets|remettre|relance|reprends|rallume|continue|lance|lancer|joue|mets|mettre|demarre)\\s+${A}${SONG}`)],
];
const VOLUME = [
  [is(`(?:(?:mets|mettre|monte|baisse|regle|passe)\\s+)?(?:le\\s+)?(?:volume|son)\\s+(?:(?:a|au|sur)\\s+)?${NUM}`), (m) => `volume ${numOf(m[1])}`],
  [is(`(?:monte|monter|augmente|augmenter)\\s+(?:${BIT}\\s+)?(?:le|la)\\s+${LOUD}(?:\\s+${BIT})?(?:\\s+de\\s+${NUM})?|${BIT}?\\s*plus\\s+fort`), (m) => `turn it up${much(m)}`],
  [is(`(?:baisse|baisser|diminue|diminuer|reduis)\\s+(?:${BIT}\\s+)?(?:le|la)\\s+${LOUD}(?:\\s+${BIT})?(?:\\s+de\\s+${NUM})?|${BIT}?\\s*moins\\s+fort`), (m) => `turn it down${much(m)}`],
  [is('(?:coupe|couper|enleve|eteins|desactive)\\s+le\\s+son|(?:mets\\s+)?(?:en\\s+)?(?:muet|sourdine)'), () => 'mute'],
  [is('(?:remets|remettre|rallume|reactive|retablis)\\s+le\\s+son'), () => 'unmute'],
];
const much = (m) => { const w = m.slice(1).filter(Boolean), n = w.find((x) => /^\d/.test(x) || TENS[x] !== undefined), b = w.find((x) => x !== n) || ''; return n ? ` by ${numOf(n)}` : /peu/.test(b) ? ' a bit' : /beaucoup/.test(b) ? ' a lot' : ''; };

const GO = /^(va-t'en|va|vas|aller|viens|venir|mets-toi|te mettre|place-toi|te placer|pose-toi|installe-toi|bouge|deplace-toi|te deplacer|retourne|reviens|remonte|monte|descends|saute|glisse|cours|marche|vole|pousse-toi|te pousser|degage|cache-toi)\b\s*(.*)$/;
const WHERE = new Set("a la le les en de du d l au aux tout toute vers moi ici un peu plus encore dans sur cote coin ecran autre ta place maison milieu centre haut bas gauche droite ma mon souris curseur pointeur et puis juste bien pres chez toi t y petit".split(' '));
const THING = /\b(?:bouton|icone|onglet|fenetre|case|barre|menu|lien|image|photo|video|titre|recherche|logo|dossier|fichier|horloge|champ|mot|texte|graphique|tableau|carte|question|exercice|ligne)\b/;
function place(t) {
  const m = GO.exec(t); if (!m) return ''; const [, verb, rest] = m, has = (r) => r.test(rest), words = rest.match(/[a-z]+/g) || [];
  if (!words.every((w) => WHERE.has(w))) return THING.test(rest) && words.length < 12 && /^(?:a|au|aux|vers|sur|pres|sous|devant|dans)\b/.test(rest) ? 'go to the button' : ''; // something on the screen: Claude looks where it is
  if (/^(?:va-t'en|pousse-toi|te pousser|degage|cache-toi)$/.test(verb) && !has(/haut|bas|gauche|droite/)) return 'go away';
  if (has(/autre ecran/)) return 'go to the other screen'; if (has(/autre coin/)) return 'go to the other corner'; if (has(/autre cote/)) return 'go to the other side';
  if (has(/ta place|chez toi|maison|ton coin/)) return 'go home';
  const up = has(/\bhaut\b/) || /monte$/.test(verb), down = has(/\bbas\b/) || verb === 'descends', side = has(/\bgauche\b/) ? 'left' : has(/\bdroite\b/) ? 'right' : '', mid = has(/\b(?:milieu|centre)\b/);
  if (has(/\bpeu\b/) && !mid && (up || down || side)) return `move a bit ${[up && 'up', down && 'down', side].filter(Boolean).join(' ')}`;
  if (up || down || side || mid) return `go to the ${[up && 'top', down && 'bottom', mid && 'middle', side].filter(Boolean).join(' ')}`;
  if (/^(?:retourne|reviens)$/.test(verb) && !words.length) return 'go back';
  if (has(/\b(?:ici|moi|souris|curseur|pointeur)\b/) || (/^(?:viens|venir)$/.test(verb) && words.every((w) => w === 'la'))) return 'come here';
  return '';
}
// "Va sur mon onglet Notion", "onglet suivant", "passe sur YouTube".
const TAB_GO = "(?:va|vas|aller|passe|passer|bascule|basculer|retourne|reviens|change|emmene-moi|mets-toi)\\s+(?:a|au|sur|dans|pour|vers)\\s+", MY = "(?:(?:l'|le\\s+|la\\s+|mon\\s+|ma\\s+|un\\s+)\\s*)?";
const TABS = [
  [is(`(?:${TAB_GO})?${MY}onglet\\s+(?:suivant|d'apres)`), () => 'next tab'], [is(`(?:${TAB_GO})?${MY}onglet\\s+precedent`), () => 'previous tab'],
  [is(`(?:${TAB_GO})?${MY}(?:onglet\\s+d'avant|(?:dernier|autre)\\s+onglet)|(?:change|changer)\\s+(?:d'|l'|mon\\s+)onglet`), () => 'switch tabs'],
  [is(`(?:${TAB_GO}|(?:ouvre|montre|affiche)(?:-moi)?\\s+)${MY}onglet\\s+(?:(?:de|du|sur|avec|d')\\s*)?(\\S.*)`), (m) => `switch to my ${m[1]} tab`],
  [is(`(?:va|passe|bascule|retourne|reviens)\\s+sur\\s+(\\S+(?:\\s\\S+)?)`), (m) => (m[1].split(' ').some((w) => WHERE.has(w) || THING.test(w)) ? '' : `switch to ${m[1]}`)],
];
const tabs = (t) => { for (const [how, en] of TABS) { const m = how.exec(t); if (m) return en(m); } return ''; };
const NOTE = /^(?:(?:prends|prendre|fais|faire|écris|écrire|ajoute|ajouter)(?:-moi)?\s+une\s+(?:petite\s+|nouvelle\s+)?note|note(?:-moi)?\s*(?=:))\s*(?::|,|que\s|qui\s+dit\s+(?:que\s+)?|disant\s+(?:que\s+)?)?\s*(\S[\s\S]*)$/iu, INTO = /^(?:ajoute|ajouter|mets|mettre|écris|écrire)\s+(\S[\s\S]*?)\s+(?:à|dans|sur)\s+mes\s+notes[\s.!]*$/iu;
const POINTS = /^(?:ca|cela|ceci|cette|ces|ce|la (?:reponse|formule|solution|derniere)|le (?:resultat|dernier|resume)|l'(?:explication|equation)|de|du|sur|pour|avec)\b/; // "une note de ça": what to write isn't in these words
const BOARD = /^(ouvre|ouvrir|montre|affiche|ferme|fermer|cache|efface|effacer|vide|nettoie)(?:-moi)?\s+(?:(?:le|ton|mon|un)\s+)?tableau(?:\s+blanc)?$/;
const LIST = /^(?:ouvre|ouvrir|montre|montrer|affiche|fais voir)(?:-moi)?\s+(?:ma|mes|la|les)\s+(?:liste(?:\s+(?:de|des)\s+(?:taches|choses a faire))?|taches|choses a faire|to-?\s?dos?)$/;

// The English command for a French one, or nothing. Anything it doesn't know goes to Claude, who knows French.
function command(said) {
  const text = String(said || '').trim(), all = bare(text); if (!text || text.length > 2000) return '';
  const cut = all.replace(BEFORE, ''), t = cut.replace(AFTER, '').replace(/\s+/g, ' '), own = text.normalize('NFC').slice(-cut.length || undefined); // the same words, with their accents still on
  const n = own.length === cut.length && (NOTE.exec(own) || INTO.exec(own)); if (n) return POINTS.test(bare(n[1])) ? '' : `take a note: ${n[1].trim()}`;
  if (!t || t.length > 90) return '';
  for (const [en, how] of MUSIC) if (how.test(t)) return en;
  for (const [how, en] of VOLUME) { const m = how.exec(t); if (m) return en(m); }
  const b = BOARD.exec(t); if (b) return `${/^(?:ferm|cache)/.test(b[1]) ? 'close' : /^(?:effac|vide|nettoie)/.test(b[1]) ? 'clear' : 'open'} the board`;
  return LIST.test(t) ? 'open my tasks' : tabs(t) || place(t);
}

// "maths demain à 17h30": only the day and the hour, so that whenOf in tasks.js finds them. The words stay as they are.
const DAYS = { dimanche: 'sunday', lundi: 'monday', mardi: 'tuesday', mercredi: 'wednesday', jeudi: 'thursday', vendredi: 'friday', samedi: 'saturday' };
const dates = (text) => String(text || '').replace(/(?<![\p{L}\d])(?:à\s+|a\s+)?(\d{1,2})\s?h(?:eures?)?(?:\s?([0-5]\d))?(?![\p{L}\d])/giu, (m, h, min) => (Number(h) < 24 ? `at ${h}:${min || '00'}` : m))
  .replace(/(?<!\p{L})(?:pour\s+)?(aujourd['’]hui|ce\s+soir|demain|dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(?:\s+prochain)?(?!\p{L})/giu, (m, w) => { const k = bare(w).replace(/\s+/g, ' '); return DAYS[k] || (k === 'demain' ? 'tomorrow' : k === 'ce soir' ? 'tonight' : 'today'); });

// What it says by itself while you talk with each other. What stands on the screen stays English.
const SAYS = {
  wrong: ['Sorry, something went wrong. Ask me again.', 'Désolé, quelque chose n’a pas marché. Redemande-moi.'],
  failed: ['Sorry, that didn’t work. I wrote down why.', 'Désolé, ça n’a pas marché. J’ai écrit pourquoi.'],
  send: ['Here it is. Read it, and say “send it” when it’s right.', 'Voilà. Lis-le, et dis « envoie » si c’est bon.'],
  delete: ['Read what I would delete, and say “delete it” when it’s right.', 'Lis ce que je vais supprimer, et dis « supprime » si c’est bon.'],
  do: ['Read it first. Say “do it”, and I will.', 'Lis d’abord. Dis « fais-le », et je le fais.'],
  offer: ['Shall I do this? Say yes, and it’s done.', 'Je le fais ? Dis oui, et c’est fait.'],
  sayit: ['Say “IT”, and it’s done.', 'Dis « IT », et c’est fait.'],
  sent: ['Sent.', 'C’est envoyé.'], deleted: ['Gone.', 'C’est supprimé.'], done: ['Done.', 'C’est fait.'], nobrief: ['I can’t get to your brief. It lives in Ridge: is it open?', 'Je n’arrive pas à lire ton brief. Il est dans Ridge : est-ce qu’il est ouvert ?'], noted: ['It’s in your notes.', 'C’est dans tes notes.'],
  saved: ['It’s in your Downloads.', 'C’est dans tes téléchargements.'],
  paste: ['It’s copied. Paste it in Claude.', 'C’est copié. Colle-le dans Claude.'], opening: ['Opening', 'J’ouvre'], noapp: ['I can’t find a program by that name.', 'Je ne trouve pas ce programme.'], nohands: ['That is turned off in my settings, under Use your screen.', 'C’est désactivé dans mes réglages, sous Use your screen.'],
  notab: ['I can’t find that tab.', 'Je ne trouve pas cet onglet.'], noridge: ['Ridge isn’t open.', 'Ridge n’est pas ouvert.'],
  web: ['Let me look that up.', 'Je cherche ça.'], look: ['Let me look in IT.', 'Je regarde dans IT.'], files: ['Let me look in your files.', 'Je regarde dans tes fichiers.'], map: ['Let me look at the map.', 'Je regarde la carte.'], check: ['One moment, I’ll check.', 'Un instant, je vérifie.'],
  there: ['', 'Me voilà.'], already: ['', 'J’y suis déjà.'], screen: ['I only see one screen.', 'Je ne vois qu’un seul écran.'],
};
const WORDS = { send: ['send it', 'envoie'], delete: ['delete it', 'supprime'], do: ['do it', 'fais-le'] };
const say = (what, lang) => (SAYS[what] || [''])[lang === 'fr' ? 1 : 0], sayIt = (word, lang) => say('sayit', lang).replace('IT', WORDS[word][lang === 'fr' ? 1 : 0]), sayIn = (where, lang) => say('look', lang).replace('IT', where);
module.exports = { bare, both, langOf, command, dates, say, sayIt, sayIn };
