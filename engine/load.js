import { dirFromAngles } from './angles.js';

export const FORMAT_VERSION = 1;

// #region pano
const cropOf = (d) => (d && d.croppedWidth ? {
  x: d.croppedX, y: d.croppedY, width: d.croppedWidth, height: d.croppedHeight,
  fullWidth: d.fullWidth, fullHeight: d.fullHeight,
} : null);

// Single image: { url, crop, levels: [] }. Tiled: url is the low-res base.
export function toPano(desc) {
  const t = desc.tiles;
  const url = t ? t.base?.url : desc.representations?.[0]?.url;
  if (!url) throw new Error(`descriptor ${desc.id}: no image url`);
  return {
    url,
    crop: cropOf(t ? t.base.panoData : desc.panoData),
    levels: t ? [{
      width: t.width, height: t.height, cols: t.cols, rows: t.rows,
      pattern: t.tilePattern, populated: t.populated ?? null,
    }] : [],
  };
}
// #endregion

// #region marker
export function toMarker(ob) {
  const { yaw, pitch } = ob.location ?? {};
  if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) {
    throw new Error(`marker ${ob.id}: bad location`);
  }
  return {
    id: ob.id,
    dir: dirFromAngles(yaw, pitch),
    distance: 5,
    rotation: [0, 0, 0],
    scale: 1,
    visual: { type: ob.type, variant: ob.variant ?? null, text: ob.label ?? '' },
    actions: ob.actions ?? [],
    arrival: ob.arrival ?? null,
  };
}
// #endregion

// #region loader
// read(path) returns parsed JSON: fetch in a browser, fs in the tests.
export async function loadScene(id, read) {
  const s = await read(`scenes/${id}.json`);
  const media = s.media.find((m) => m.type === 'panorama');
  if (!media) throw new Error(`scene ${id}: no panorama`);
  const desc = await read(media.descriptor);
  return {
    version: FORMAT_VERSION,
    id,
    title: s.title,
    description: s.description ?? '',
    pano: toPano(desc),
    bearing: desc.orientation?.bearingOfCenter ?? null,
    markers: (s.objects ?? []).map(toMarker),
  };
}

export async function loadTour(id, read) {
  const t = await read(`tours/${id}.json`);
  const scenes = await Promise.all(t.scenes.map((sid) => loadScene(sid, read)));
  return { id: t.id, title: t.title, start: t.start, scenes };
}
// #endregion
