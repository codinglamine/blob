// Makes the films of the website out of the recordings (stage.js): only the waiting is cut out, and what is empty all round.
//   node tools/film/cut.js <folder with the recordings> [name]
// keep: from and to, in seconds. crop: left, top, width, height, in the recording. poster: the second of the first picture, in the film.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const FILMS = {
  fall: { keep: [[0.4, 2.3], [5.9, 16.2]], crop: [110, 90, 1300, 770], poster: 7 },
  three: { keep: [[0.4, 2.4], [10.2, 20.8]], crop: [380, 80, 800, 720], poster: 6 },
  page: { keep: [[0.4, 2.2], [4.0, 9.7]], crop: [90, 70, 1100, 760], poster: 5.6 },
  homework: { keep: [[0.3, 13.1]], crop: [90, 0, 1320, 860], poster: 11 },
  agents: { keep: [[0.4, 2.2], [3.5, 6.0], [7.1, 9.8], [29.4, 31.6], [39.8, 41.8], [58.9, 68.6]], crop: [160, 40, 800, 840], poster: 6.4 },
};
const from = path.resolve(process.argv[2]), out = path.join(__dirname, '..', '..', 'site', 'films'), only = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const run = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
for (const [name, { keep, crop: [x, y, w, h], poster }] of Object.entries(FILMS)) {
  if (only && only !== name) continue; const src = path.join(from, name + '.mp4'), to = path.join(out, name + '.mp4'), when = keep.map(([a, b]) => `between(t,${a},${b})`).join('+');
  // The recording has no word about its colours (they are the old kind); browsers want to be told, or the ground gets another tint than the page.
  run('-i', src, '-an', '-vf', `fps=60,select='${when}',setpts=N/60/TB,crop=${w}:${h}:${x}:${y},scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=tv:out_range=tv,format=yuv420p`, '-r', '60', '-c:v', 'libx264', '-preset', 'slower', '-crf', '23', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', to);
  run('-ss', String(poster), '-i', to, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86', path.join(out, name + '.webp'));
  const s = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', to]).toString().trim(); console.log(name, `${w}x${h}`, (w / h).toFixed(3), s + ' s', Math.round(fs.statSync(to).size / 1024) + ' KB');
}
