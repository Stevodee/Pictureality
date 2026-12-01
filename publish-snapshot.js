// publish-snapshot.js
// Pure logic for publishing a tour to the live site. No DOM, no GitHub calls:
// the caller supplies getJSON(path), which must read SAVED repo state
// (raw.githubusercontent.com), never the editor's in-memory copy.
//
// Output is one self-contained snapshot per tour: published/<id>.json.
// Presence of that file is the "live" state (same rule as admin-multi).
//
// Publishing is blocked by any ERROR. Warnings do not block.

export const SNAPSHOT_FORMAT = 'pictureality-snapshot/1';

// New snapshots go to their own folder, so the live tours keep working on the
// old viewer until the new one is deployed. Change this in one place only.
export const PUBLISH_DIR = 'published/v2';

// Extra published names for a tour, so existing links keep working.
// Written on publish, removed on unpublish. Edit here, not in the editor UI.
export const ALIASES = {
  'gibson-house': ['my-tour'],
};

const wrap180 = d => ((d + 180) % 360 + 360) % 360 - 180;

export function validateTour(tour, scenes, descriptors) {
  const errors = [], warnings = [];
  const ids = tour.scenes || [];
  const bc = {}, ref = {}, links = {}, first = {};

  for (const id of ids) {
    const sc = scenes[id];
    if (!sc) { errors.push({ scene: id, msg: `scene file missing: ${id}` }); links[id] = []; continue; }
    links[id] = [];
    for (const ob of sc.objects || []) {
      const g = (ob.actions || []).find(a => a.type === 'goto');
      if (!g) continue;
      links[id].push({ to: g.scene, yaw: ob.location.yaw, v: ob.variant || 'door' });
    }
    const d = descriptors[id];
    const o = d && d.orientation;
    if (!d) errors.push({ scene: id, msg: `descriptor missing: ${id}` });
    else if (!o || o.bearingOfCenter == null) errors.push({ scene: id, msg: `no bearing: ${id}` });
    else {
      bc[id] = o.bearingOfCenter; ref[id] = o.reference;
      if (o.confidence === 'estimated') warnings.push({ scene: id, msg: `bearing is estimated, not measured: ${id}` });
    }
  }

  for (const a of ids) for (const l of links[a] || []) {
    if (!ids.includes(l.to)) errors.push({ scene: a, msg: `${a} -> ${l.to}: target not in this tour` });
    if (!first[a + '|' + l.to]) first[a + '|' + l.to] = l;
  }

  const refs = [...new Set(Object.values(ref))];
  if (refs.length > 1) errors.push({ msg: `mixed bearing references in one tour: ${refs.join(', ')}` });

  const reach = s => {
    const seen = new Set([s]), st = [s];
    while (st.length) for (const l of links[st.pop()] || [])
      if (ids.includes(l.to) && !seen.has(l.to)) { seen.add(l.to); st.push(l.to); }
    return seen;
  };
  const start = tour.start && ids.includes(tour.start) ? tour.start : ids[0];
  if (!start) errors.push({ msg: 'tour has no scenes' });
  else {
    const r = reach(start);
    for (const id of ids) {
      if (!r.has(id)) errors.push({ scene: id, msg: `unreachable from ${start}: ${id}` });
      else if (!reach(id).has(start)) errors.push({ scene: id, msg: `dead end (no way back to ${start}): ${id}` });
    }
  }

  let checked = 0;
  for (const a of ids) for (const b of ids) {
    if (!(a < b)) continue;
    const x = first[a + '|' + b], y = first[b + '|' + a];
    if (!x || !y || bc[a] == null || bc[b] == null) continue;
    if (x.v === 'stairs' || y.v === 'stairs') continue;
    checked++;
    const r = wrap180(bc[b] - bc[a] - wrap180(x.yaw - y.yaw - 180));
    const lim = ['door', 'room'].some(v => v === x.v || v === y.v) ? 45 : 15;
    if (Math.abs(r) > 150) errors.push({ scene: a, msg: `${a} <-> ${b}: ${r.toFixed(0)}° residual, bearing probably flipped` });
    else if (Math.abs(r) > lim) warnings.push({ scene: a, msg: `${a} <-> ${b}: ${r.toFixed(1)}° residual (limit ${lim}°)` });
  }

  return { errors, warnings, stats: { scenes: ids.length, reciprocalPairs: checked } };
}

// Every published file a tour owns: its main file plus any aliases.
export function publishPaths(tourId) {
  return [`${PUBLISH_DIR}/${tourId}.json`, ...(ALIASES[tourId] || []).map(a => `${PUBLISH_DIR}/${a}.json`)];
}

// Builds the snapshot. Returns { ok, errors, warnings, snapshot, paths }.
// paths lists every published file this tour should own (main + aliases).
export async function buildSnapshot(tourId, getJSON, { now = new Date() } = {}) {
  let tour;
  try { tour = await getJSON(`tours/${tourId}.json`); }
  catch (e) { return { ok: false, errors: [{ msg: `cannot read tours/${tourId}.json: ${e.message}` }], warnings: [] }; }

  const scenes = {}, descriptors = {}, loadErrors = [];
  for (const id of tour.scenes || []) {
    try { scenes[id] = await getJSON(`scenes/${id}.json`); }
    catch (e) { loadErrors.push({ scene: id, msg: `cannot read scenes/${id}.json` }); continue; }
    const dPath = scenes[id].media && scenes[id].media[0] && scenes[id].media[0].descriptor;
    try { descriptors[id] = await getJSON(dPath); }
    catch (e) { loadErrors.push({ scene: id, msg: `cannot read ${dPath}` }); }
  }

  const { errors, warnings, stats } = validateTour(tour, scenes, descriptors);
  const allErrors = [...loadErrors, ...errors];
  if (allErrors.length) return { ok: false, errors: allErrors, warnings, stats };

  const snapshot = {
    format: SNAPSHOT_FORMAT,
    id: tour.id,
    title: tour.title,
    generatedAt: now.toISOString(),
    tour,
    scenes,
    descriptors,
  };
  const paths = publishPaths(tour.id);
  return { ok: true, errors: [], warnings, stats, snapshot, paths };
}
