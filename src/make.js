// Making something: slides, a document, a design, a whiteboard, a page, a 3D model. Claude's own app has a maker for each, and
// other programs can't start those by themselves. So Blob writes the whole request, and opens Claude with it filled in: you read
// it and press Enter. The way in is a link Anthropic made for this (support.claude.com, "Open Claude Desktop with a link").
const KINDS = {
  slides: ['Slides', 'Use Claude Slides.'], doc: ['Document', 'Use Claude Docs.'], sheet: ['Spreadsheet', 'Use Claude Sheets.'], design: ['Design', 'Use Claude Design.'],
  whiteboard: ['Whiteboard', 'Use Claude Whiteboards.'], '3d': ['3D model', 'Use 3D Builds.'], data: ['Dashboard', 'Use Claude Data.'], page: ['Page', 'Make this as an artifact: a page of its own.'],
};
const APP = 'claude://claude.ai/new', WEB = 'https://claude.ai/new', LONGEST = 2081; // Windows opens no longer link than this
const makeIn = (text) => { const m = /\{\{\s*make\s+([a-z0-9]{2,10})\s*\|\s*([^{}]{3,8000}?)\s*\}\}/i.exec(String(text || '')), kind = m && m[1].toLowerCase(); return m && Object.hasOwn(KINDS, kind) ? { kind, what: m[2] } : null; };
const isOurs = (link) => typeof link === 'string' && link.length <= LONGEST && /^claude:\/\/claude\.ai\/new(?:\?q=[\w%.!~*'()-]*)?$/.test(link);
// What to open, and what to put on the clipboard when it can't go along in the link: too long, or there is no Claude app here.
function handOff({ kind, what }, hasApp) {
  const [name, use] = KINDS[kind], text = `${use}\n\n${what}`, link = `${APP}?q=${encodeURIComponent(text)}`;
  return { name, text, ...(hasApp && link.length <= LONGEST ? { open: link, copy: '' } : { open: hasApp ? APP : WEB, copy: text }) };
}
module.exports = { KINDS, makeIn, handOff, isOurs };
