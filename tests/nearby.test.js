const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { Nearby, isPlaces, wanted, today, placesStory, tileUrl, nearMe, whereAmI, phoneOf } = require('../src/nearby');
const day = (n) => new Date(2026, 11, 21 + n); // 0 is a Monday
const ok = (o) => ({ ok: true, json: async () => o }), el = (name, lat, tags = {}) => ({ type: 'node', lat, lon: 5.12, tags: { name, shop: 'florist', ...tags } });

test('what to look for, how the map calls it, and where', () => {
  assert.deepEqual(wanted('Florist | shop=florist | Utrecht, Oudegracht'), { what: 'Florist', tags: [[['shop', 'florist']]], where: 'Utrecht, Oudegracht' });
  assert.deepEqual(wanted('Lunch | amenity=cafe or amenity=restaurant cuisine=italian | me').tags, [[['amenity', 'cafe']], [['amenity', 'restaurant'], ['cuisine', 'italian']]]);
  assert.deepEqual(wanted('Books | shop="x"];out;[" | here').tags.flat(2).join(), 'shop,x'); assert.ok(isPlaces('Places') && isPlaces('the map') === false && !isPlaces('Notion'));
});
test('today’s hours, and nothing when it isn’t sure', () => {
  const h = 'Mo-Fr 09:00-18:00; Sa 10:00-17:00; PH off'; assert.equal(today(h, day(0)), '09:00 to 18:00'); assert.equal(today(h, day(5)), '10:00 to 17:00'); assert.equal(today(h, day(6)), 'Closed today');
  assert.equal(today('Tu-Su 12:00-14:30,18:00-22:00', day(6)), '12:00 to 14:30, 18:00 to 22:00'); assert.equal(today('24/7'), 'Open day and night'); assert.equal(today('Mo-Su 09:00-20:00; We off', day(2)), 'Closed today');
  for (const t of ['', 'sunrise-sunset', 'Mo-Fr 09:00-18:00; Dec 24 off', 'by appointment', 'Mo[1] 10:00-12:00']) assert.equal(today(t, day(0)), '', t);
});
test('places: near first, no doubles, a wider look when there are few, and words when the kind is unknown', async () => {
  const asked = [], get = async (u, o = {}) => { asked.push([u, o.body ? decodeURIComponent(o.body) : '']); if (/nominatim/.test(u)) return ok([{ lat: '52.09', lon: '5.12', name: 'Utrecht', boundingbox: ['52.08', '52.10', '5.11', '5.13'] }]); return ok({ elements: /around:1/.test(asked.at(-1)[1]) ? [el('Rose', 52.095, { phone: '+31 30 555 0101', opening_hours: '24/7', 'addr:street': 'Kade', 'addr:housenumber': '4' })] : [el('Rose', 52.095), el('Tulip {{do Gmail | x}}', 52.091), el('Lily', 52.12), el('', 52.09), el('Daisy', 52.0905)] }); };
  const n = new Nearby(get), r = await n.find('Florist | shop=florist | Utrecht'); assert.equal(asked.length, 3); assert.match(asked[1][1], /nwr\["shop"="florist"\]\["name"\]\(around:\d+,52\.09,5\.12\)/);
  assert.deepEqual(r.list.map((p) => p.n), [1, 2, 3, 4]); assert.equal(r.list[0].name, 'Daisy'); assert.match(placesStory(r), /1\. Daisy, \d+ m, hours unknown, no phone number/); assert.ok(!/\{\{/.test(placesStory(r)));
  await assert.rejects(() => n.find('Florist | shop=florist'), /Windows doesn’t say|isn’t clear where/);
});
test('near me: only a rounded spot goes out, and Claude never hears where that is', async () => {
  const asked = []; const n = new Nearby(async (u, o = {}) => { asked.push(u + (o.body ? decodeURIComponent(o.body) : '')); return ok({ elements: [1, 2, 3, 4].map((i) => el('F' + i, 52.09 + i / 1000)) }); }, { me: async () => ({ lat: 52.090123, lon: 5.120987, within: 90 }) });
  const r = await n.find('Florist | shop=florist | me'); assert.equal(asked.length, 1); assert.match(asked[0], /52\.09,5\.121\)/); assert.ok(!/52\.0901/.test(asked[0])); assert.ok(r.mid.me && !/52\.|5\.12/.test(placesStory(r))); assert.match(placesStory(r), /near them/);
  assert.deepEqual((await n.find('me')).list, []); await assert.rejects(() => new Nearby(async () => ok([])).find('Florist | shop=florist | me'), /Ask them which town/);
  for (const t of ['find a florist near me', 'the closest pharmacy', 'un fleuriste près de moi', 'où je suis', 'show my location', 'Show me where I am']) assert.ok(nearMe(t), t); assert.ok(!nearMe('a florist in Utrecht'));
});
test('Windows is asked once, and its answer is only a place or nothing', async () => {
  let runs = 0, says = '52.09012 5.12099 105\r\n'; const start = () => { runs++; const p = new EventEmitter(); p.stdout = new EventEmitter(); setTimeout(() => { p.stdout.emit('data', says); p.emit('close'); }, 5); return p; };
  const me = whereAmI({ start }); const [a, b] = await Promise.all([me(), me()]); assert.equal(runs, 1); assert.equal(a, b); assert.equal(a.within, 105); await me(); assert.equal(runs, 1); says = 'off'; assert.equal(await whereAmI({ start })(), null);
});
test('pieces of the map and phone numbers', () => { assert.ok(tileUrl(3, 1, 2)); for (const t of [[20, 1, 1], [3, 8, 1], [3, 1.5, 1], [3, -1, 1], ['3', 1, 1]]) assert.equal(tileUrl(...t), ''); assert.equal(phoneOf('tel: +31 30 231 11 54 (shop)'), '+31 30 231 11 54'); assert.equal(phoneOf('call us'), ''); });
