/** WGS84 to SVY21 (EPSG:3414), standard transverse Mercator series. */
export function svy21(latDeg, lonDeg) {
  const r = Math.PI / 180, a = 6378137, f = 1 / 298.257223563, e2 = 2 * f - f * f, e4 = e2 * e2, e6 = e4 * e2, lat0 = 1.366666 * r, lon0 = 103.833333 * r;
  const A0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256, A2 = (3 / 8) * (e2 + e4 / 4 + (15 * e6) / 128), A4 = (15 / 256) * (e4 + (3 * e6) / 4), A6 = (35 * e6) / 3072;
  const M = q => a * (A0 * q - A2 * Math.sin(2 * q) + A4 * Math.sin(4 * q) - A6 * Math.sin(6 * q));
  const lat = latDeg * r, s = Math.sin(lat), c = Math.cos(lat), t = Math.tan(lat), rho = (a * (1 - e2)) / (1 - e2 * s * s) ** 1.5, nu = a / Math.sqrt(1 - e2 * s * s), psi = nu / rho, w = lonDeg * r - lon0;
  return [28001.642 + nu * w * c * (1 + (w ** 2 / 6) * c ** 2 * (psi - t ** 2)), 38744.572 + M(lat) - M(lat0) + nu * s * c * (w ** 2 / 2 + (w ** 4 / 24) * c ** 2 * (4 * psi ** 2 + psi - t ** 2))];
}
