// Run from the repo root:  node engine/test.mjs
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { dirFromAngles, anglesFromDir } from './angles.js';
import { loadScene, loadTour } from './load.js';

const read = async (p) => JSON.parse(await readFile(p, 'utf8'));
const ids = async (dir) => (await readdir(dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const near = (a, b) => Math.abs(a - b) < 1e-6;
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

// #region known directions
for (const [yaw, pitch, want] of [[0, 0, [0, 0, 1]], [90, 0, [-1, 0, 0]], [-90, 0, [1, 0, 0]], [0, 90, [0, 1, 0]]]) {
  dirFromAngles(yaw, pitch).forEach((v, i) => assert.ok(near(v, want[i]), `yaw ${yaw} pitch ${pitch}`));
}
// #endregion

// #region every scene
const sceneIds = await ids('scenes');
let markers = 0, tiled = 0;
const problems = [];
for (const id of sceneIds) {
  const raw = await read(`scenes/${id}.json`);
  const s = await loadScene(id, read);
  assert.equal(s.markers.length, (raw.objects ?? []).length, `${id}: marker count`);
  s.markers.forEach((m, i) => {
    const a = anglesFromDir(m.dir), o = raw.objects[i].location;
    assert.ok(near(wrap(a.yaw - o.yaw), 0) && near(a.pitch, o.pitch), `${id}/${m.id}: round trip`);
    for (const act of m.actions) {
      if (act.type === 'goto' && !sceneIds.includes(act.scene)) problems.push(`${id}: missing target ${act.scene}`);
    }
  });
  const local = s.pano.url.replace(/^https:\/\/stevodee\.github\.io\/Pictureality\//i, '');
  if (!local.startsWith('http') && !existsSync(decodeURIComponent(local))) problems.push(`${id}: missing image ${local}`);
  markers += s.markers.length;
  if (s.pano.levels.length) tiled++;
}
// #endregion

// #region every tour
for (const id of await ids('tours')) {
  const t = await loadTour(id, read);
  console.log(`${id}: ${t.scenes.length} scenes, ${t.scenes.reduce((n, s) => n + s.markers.length, 0)} markers`);
}
// #endregion

console.log(`\n${sceneIds.length} scenes, ${markers} markers, ${tiled} tiled`);
if (problems.length) console.log(problems.join('\n'));
else console.log('PASS');
process.exitCode = problems.length ? 1 : 0;
