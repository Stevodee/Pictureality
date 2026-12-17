// #region angles
// Axes: +Z = yaw 0 (centre of the pano), +Y = up, +yaw turns RIGHT (toward -X),
// +pitch looks UP. Same convention as public-viewer-xr-spike.html.
const RAD = Math.PI / 180;

export function dirFromAngles(yaw, pitch) {
  const y = yaw * RAD, p = pitch * RAD;
  return [-Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
}

export function anglesFromDir([x, y, z]) {
  const len = Math.hypot(x, y, z);
  return {
    yaw: Math.atan2(-x, z) / RAD,
    pitch: Math.asin(Math.max(-1, Math.min(1, y / len))) / RAD,
  };
}
// #endregion
