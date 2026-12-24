// Whose turn is it? Small judgements about what was heard: are you done, are you going on, was it meant for Blob at all.
const { bare, both, langOf } = require('./french');
const NOTHING_MORE = both(/^\W*(?:no|nope|stop|thanks?|thank you|that[’']?s (?:it|all)|never ?mind|nothing|bye|goodbye|okay|ok|no,? (?:thanks|thank you))(?:\W+(?:blob|thanks|thank you|bye|that[’']?s (?:it|all)))*\W*$/i,
  /^\W*(?:non|non merci|stop|arrete|merci|merci beaucoup|c'est (?:bon|tout)|rien|laisse(?: tomber)?|ca ira|au revoir|a plus|bonne nuit|d'accord|ok)(?:\W+(?:blob|merci|beaucoup|c'est (?:bon|tout)|au revoir|a plus))*\W*$/);
const YES = both(/^\W*(?:yes|yeah|yep|yup|sure|okay|ok|do it|do that|go ahead|go for it|please do|sounds good|perfect|correct|right|that[’']?s right)(?:\W+(?:please|do it|do that|go ahead|thanks|thank you|blob|sure|that[’']?s (?:right|good|fine)))*\W*$/i,
  /^\W*(?:oui|ouais|ouaip|d'accord|ok|vas-y|fais-le|fais ca|allez|allez-y|parfait|c'est (?:ca|bon)|bien sur|exactement|carrement|bonne idee)(?:\W+(?:oui|s'il te plait|stp|fais-le|fais ca|vas-y|merci|blob|c'est (?:ca|bon|parfait)))*\W*$/);
const NO = both(/^\W*(?:no|nope|nah|don[’']?t|stop|cancel|never ?mind|leave it|not now|wait)(?:\W+(?:thanks|thank you|don[’']?t|do that|do it|cancel|blob|not now|please|leave it|wait))*\W*$/i,
  /^\W*(?:non|nan|stop|arrete|annule|attends|laisse(?: tomber)?|pas maintenant|surtout pas|ne (?:le )?fais pas(?: ca)?)(?:\W+(?:non|merci|annule|blob|pas maintenant|laisse(?: tomber)?|attends|s'il te plait|stp))*\W*$/);
// A mail can't be taken back, so a loose "yes" in the room is not enough when you say it out loud: "send it".
const SEND = both(/^\W*(?:(?:yes|yeah|yep|okay|ok|sure|perfect|please|great|good)\W+)*(?:(?:you\s+)?can\s+)?send\s+(?:it|that|this|(?:the|that|this|my)\s+(?:e-?mail|mail|reply|message))(?:\W+(?:please|now|off|thanks|thank you|blob))*\W*$/i,
  /^\W*(?:(?:oui|ouais|ok|d'accord|parfait|super|vas-y|allez)\W+)*(?:envoie(?:-(?:le|la|les))?|tu peux (?:l'|les )envoyer)(?:\s+(?:ca|(?:le|la|ce|cette|mon|ma)\s+(?:e-?mail|mail|reponse|message)))?(?:\W+(?:s'il te plait|stp|maintenant|merci|blob))*\W*$/);
// The same for what is gone afterwards, and for what other people get to see: the word itself has to be said.
const GONE = both(/^\W*(?:(?:yes|yeah|yep|okay|ok|sure)\W+)*(?:(?:you\s+)?can\s+)?(?:delete|remove|trash|cancel)\s+(?:it|that|this|them|those|these|all(?:\s+of\s+(?:it|them))?|both(?:\s+of\s+them)?)(?:\W+(?:all|please|now|thanks|thank you|blob))*\W*$/i,
  /^\W*(?:(?:oui|ouais|ok|d'accord|vas-y|allez)\W+)*(?:(?:supprime|efface|enleve|retire)(?:-(?:le|la|les))?(?:\s+(?:ca|tout|tous|toutes|les deux))?|tu peux (?:le|la|les|tout) (?:supprimer|effacer|enlever))(?:\W+(?:tout|tous|s'il te plait|stp|maintenant|merci|blob))*\W*$/);
const DOIT = both(/^\W*(?:(?:yes|yeah|yep|okay|ok|sure|please)\W+)*(?:do it|do that|go ahead|go for it)(?:\W+(?:please|now|thanks|thank you|blob))*\W*$/i, /^\W*(?:(?:oui|ouais|ok|d'accord|allez)\W+)*(?:fais-le|fais ca|vas-y)(?:\W+(?:s'il te plait|stp|maintenant|merci|blob))*\W*$/);
const SAID = { send: SEND, delete: GONE, do: DOIT };
// Is this you, going on with what you were saying? Not a cough, and not only "okay" or "um".
const goesOn = (t) => (String(t || '').replace(/(?<!\p{L})(?:merci(?: beaucoup)?|d['’]accord|oui|ouais|non|euh+|ben|bah|bon|alors|voilà|donc|ah)(?!\p{L})/giu, ' ').replace(/\bthank(?:s| you)(?: (?:very|so) much| for watching)?\b/gi, ' ').replace(/\b(?:okay|ok|u+m+|u+h+|hm+|oh|ah|yeah|yes|right|so|well|like|the|a)\b/gi, ' ').match(/[\p{L}\p{N}’']+/gu) || []).length >= 2;
// After an answer it listens for something more. What it hears then may be a scrap of a talk with somebody else: "is", "I do",
// "yeah". That is no question. After a question of its own every word can be the answer. asked: it had asked you something.
const SCRAP = new Set('a an the this that these those it its is are was be am i me my you your he she we they them his her our do does did done have has had to of in on at for with and or but so if as not oh ah um uh hmm hm mm yeah yes yep ok okay right well just like really here there got get go'.split(' ').concat('le la les un une des du de et ou mais donc que qui je tu il elle on nous vous ils ce cest ca jai jy oui ouais non euh ben bah bon alors voila daccord merci hein si pour avec dans mon ma mes ton ta en y'.split(' ')));
const scrap = (t, asked) => { const w = bare(t).replace(/'/g, '').match(/[\p{L}\p{N}]+/gu) || []; return !w.length || (!asked && w.length < 4 && w.every((x) => SCRAP.has(x))); };
// How long it waits when you fall silent. After "and" or "because" you are still thinking, and only a whole question is surely
// done: the speech model puts a full stop after everything, so that says nothing. A click on the blob sends it at once.
const HANGING = /(?:,|\b(?:and|but|or|so|because|cause|the|a|an|to|of|for|with|in|on|at|is|are|was|if|when|that|which|who|my|your|like|u+m+|u+h+|er+m*|hm+|then|what[’']?s|how|why|about|from|than|as|i|it[’']?s|can you|could you|let me))\W*$/i;
const DANGLING = /(?:,|\b(?:et|mais|ou|donc|parce que|parce qu'|car|le|la|les|un|une|des|de|du|d'|l'|a|au|aux|pour|avec|dans|sur|en|est|sont|si|quand|que|qu'|qui|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cette|ces|euh+|genre|puis|alors|comment|pourquoi|c'est|c'est quoi|je|tu|il|elle|j'ai|tu peux|est-ce que|quel|quelle|entre|entre))\W*$/;
const patience = (t) => (HANGING.test(t) || (langOf(t) === 'fr' && DANGLING.test(bare(t))) ? 4000 : /\w\W+\w+\W+\w.*\?\W*$/.test(t) ? 1200 : 2200);
// "Stop", with a scrap of its own voice stuck to it: "Let stop." own: what it was saying, for that may end in "stop" too.
const halts = (t, own = '') => { const w = bare(t).match(/[\p{L}\p{N}']+/gu) || [], last = w[w.length - 1]; return w.length > 0 && w.length < 4 && /^(?:stop|arrete)$/.test(last) && !(bare(own).match(/[\p{L}\p{N}']+/gu) || []).includes(last); };
module.exports = { halts, NOTHING_MORE, YES, NO, SEND, SAID, goesOn, scrap, patience };
