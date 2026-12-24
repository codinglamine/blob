// Whose turn is it? Small judgements about what was heard: are you done, are you going on, was it meant for Blob at all.
const NOTHING_MORE = /^\W*(?:no|nope|stop|thanks?|thank you|that[’']?s (?:it|all)|never ?mind|nothing|bye|goodbye|okay|ok|no,? (?:thanks|thank you))(?:\W+(?:blob|thanks|thank you|bye|that[’']?s (?:it|all)))*\W*$/i;
const YES = /^\W*(?:yes|yeah|yep|yup|sure|okay|ok|do it|do that|go ahead|go for it|please do|sounds good|perfect|correct|right|that[’']?s right)(?:\W+(?:please|do it|do that|go ahead|thanks|thank you|blob|sure|that[’']?s (?:right|good|fine)))*\W*$/i;
const NO = /^\W*(?:no|nope|nah|don[’']?t|stop|cancel|never ?mind|leave it|not now|wait)(?:\W+(?:thanks|thank you|don[’']?t|do that|do it|cancel|blob|not now|please|leave it|wait))*\W*$/i;
// A mail can't be taken back, so a loose "yes" in the room is not enough when you say it out loud: "send it".
const SEND = /^\W*(?:(?:yes|yeah|yep|okay|ok|sure|perfect|please|great|good)\W+)*(?:(?:you\s+)?can\s+)?send\s+(?:it|that|this|(?:the|that|this|my)\s+(?:e-?mail|mail|reply|message))(?:\W+(?:please|now|off|thanks|thank you|blob))*\W*$/i;
// Is this you, going on with what you were saying? Not a cough, and not only "okay" or "um".
const goesOn = (t) => (String(t || '').replace(/\bthank(?:s| you)(?: (?:very|so) much| for watching)?\b/gi, ' ').replace(/\b(?:okay|ok|u+m+|u+h+|hm+|oh|ah|yeah|yes|right|so|well|like|the|a)\b/gi, ' ').match(/[\p{L}\p{N}’']+/gu) || []).length >= 2;
// After an answer it listens for something more. What it hears then may be a scrap of a talk with somebody else: "is", "I do",
// "yeah". That is no question. After a question of its own every word can be the answer. asked: it had asked you something.
const SCRAP = new Set('a an the this that these those it its is are was be am i me my you your he she we they them his her our do does did done have has had to of in on at for with and or but so if as not oh ah um uh hmm hm mm yeah yes yep ok okay right well just like really here there got get go'.split(' '));
const scrap = (t, asked) => { const w = String(t || '').toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) || []; return !w.length || (!asked && w.length < 4 && w.every((x) => SCRAP.has(x))); };
// How long it waits when you fall silent. After "and" or "because" you are still thinking, and only a whole question is surely
// done: the speech model puts a full stop after everything, so that says nothing. A click on the blob sends it at once.
const HANGING = /(?:,|\b(?:and|but|or|so|because|cause|the|a|an|to|of|for|with|in|on|at|is|are|was|if|when|that|which|who|my|your|like|u+m+|u+h+|er+m*|hm+|then|what[’']?s|how|why|about|from|than|as|i|it[’']?s|can you|could you|let me))\W*$/i;
const patience = (t) => (HANGING.test(t) ? 4000 : /\w\W+\w+\W+\w.*\?\W*$/.test(t) ? 1200 : 2200);
module.exports = { NOTHING_MORE, YES, NO, SEND, goesOn, scrap, patience };
