/* TERRAVEX APEX v130 — robust single-contour polygon tessellation for live 3D + CAD export. */
(function (root) {
  'use strict';
  if (root.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130) return;

  const EPS = 1e-9;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const signedArea = (p) => {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  };
  const onSegment = (p, a, b) => Math.abs(cross(a, b, p)) <= EPS &&
    p[0] >= Math.min(a[0], b[0]) - EPS && p[0] <= Math.max(a[0], b[0]) + EPS &&
    p[1] >= Math.min(a[1], b[1]) - EPS && p[1] <= Math.max(a[1], b[1]) + EPS;
  function segmentsIntersect(a, b, c, d) {
    const o1 = cross(a, b, c), o2 = cross(a, b, d), o3 = cross(c, d, a), o4 = cross(c, d, b);
    if (((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) &&
        ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS))) return true;
    return onSegment(c, a, b) || onSegment(d, a, b) || onSegment(a, c, d) || onSegment(b, c, d);
  }
  function pointInTriangle(p, a, b, c) {
    const c1 = cross(a, b, p), c2 = cross(b, c, p), c3 = cross(c, a, p);
    return c1 >= -EPS && c2 >= -EPS && c3 >= -EPS;
  }
  function pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (onSegment(point, a, b)) return true;
      const hit = ((a[1] > point[1]) !== (b[1] > point[1])) &&
        (point[0] < (b[0] - a[0]) * (point[1] - a[1]) / ((b[1] - a[1]) || Number.EPSILON) + a[0]);
      if (hit) inside = !inside;
    }
    return inside;
  }
  function cleanPolygon(input) {
    if (!Array.isArray(input) || input.length < 3) throw new Error('Polygon requires at least three vertices.');
    let p = input.map((v, i) => {
      if (!Array.isArray(v) || v.length < 2 || !Number.isFinite(Number(v[0])) || !Number.isFinite(Number(v[1]))) {
        throw new Error('Polygon contains a non-finite coordinate at vertex ' + i + '.');
      }
      return [Number(v[0]), Number(v[1])];
    });
    const dedup = [];
    for (const v of p) if (!dedup.length || dist2(v, dedup[dedup.length - 1]) > EPS * EPS) dedup.push(v);
    if (dedup.length > 3 && dist2(dedup[0], dedup[dedup.length - 1]) <= EPS * EPS) dedup.pop();
    p = dedup;
    let changed = true, guard = 0;
    while (changed && p.length > 3 && guard++ < input.length * 2) {
      changed = false;
      for (let i = 0; i < p.length; i++) {
        const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length];
        if (Math.abs(cross(a, b, c)) <= EPS && onSegment(b, a, c)) {
          p.splice(i, 1); changed = true; break;
        }
      }
    }
    if (p.length < 3) throw new Error('Polygon collapsed after duplicate/collinear cleanup.');
    const area = signedArea(p);
    if (!Number.isFinite(area) || Math.abs(area) <= EPS) throw new Error('Polygon area is zero or numerically unstable.');
    if (area < 0) p.reverse();
    return p;
  }
  function checkSimple(p) {
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      for (let j = i + 1; j < n; j++) {
        if (j === i || j === (i + 1) % n || i === (j + 1) % n) continue;
        const c = p[j], d = p[(j + 1) % n];
        if (segmentsIntersect(a, b, c, d)) throw new Error('Self-intersecting or touching polygon boundary detected.');
      }
    }
  }
  function triangulate(input) {
    try {
      const vertices = cleanPolygon(input);
      checkSimple(vertices);
      const expectedArea = Math.abs(signedArea(vertices));
      const ring = vertices.map((_, i) => i);
      const triangles = [];
      let safety = vertices.length * vertices.length * 2;
      while (ring.length > 3 && safety-- > 0) {
        let earFound = false;
        for (let k = 0; k < ring.length; k++) {
          const ia = ring[(k + ring.length - 1) % ring.length], ib = ring[k], ic = ring[(k + 1) % ring.length];
          const a = vertices[ia], b = vertices[ib], c = vertices[ic];
          if (cross(a, b, c) <= EPS) continue;
          let contains = false;
          for (let j = 0; j < ring.length; j++) {
            const ip = ring[j];
            if (ip === ia || ip === ib || ip === ic) continue;
            if (pointInTriangle(vertices[ip], a, b, c)) { contains = true; break; }
          }
          if (contains) continue;
          const midpoint = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
          if (!pointInPolygon(midpoint, vertices)) continue;
          triangles.push([ia, ib, ic]);
          ring.splice(k, 1);
          earFound = true;
          break;
        }
        if (!earFound) throw new Error('No valid ear found; polygon may be degenerate or non-simple.');
      }
      if (ring.length !== 3 || cross(vertices[ring[0]], vertices[ring[1]], vertices[ring[2]]) <= EPS) {
        throw new Error('Final polygon ear is invalid.');
      }
      triangles.push([ring[0], ring[1], ring[2]]);
      let triangleArea = 0;
      for (const t of triangles) {
        const a = vertices[t[0]], b = vertices[t[1]], c = vertices[t[2]];
        const ar = cross(a, b, c) / 2;
        if (!(ar > EPS)) throw new Error('Tessellation produced a reversed or zero-area triangle.');
        triangleArea += ar;
        const centroid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
        if (!pointInPolygon(centroid, vertices)) throw new Error('Tessellation triangle escaped the footprint boundary.');
      }
      const areaError = Math.abs(triangleArea - expectedArea) / Math.max(expectedArea, EPS);
      if (triangles.length !== vertices.length - 2 || areaError > 1e-7) {
        throw new Error('Tessellation area/count check failed (' + triangles.length + ' triangles, ' + areaError + ' relative area error).');
      }
      return { ok: true, vertices, triangles, area: expectedArea, triangleArea, areaError, method: 'EAR-CLIPPING-CCW', reason: null };
    } catch (error) {
      return { ok: false, vertices: [], triangles: [], area: 0, triangleArea: 0, areaError: null, method: 'OUTLINE-ONLY', reason: String(error && error.message || error) };
    }
  }
  root.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130 = {
    version: 'v130.0.0', triangulate, signedArea, pointInPolygon
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TERRAVEX_FOOTPRINT_RENDER_GEOMETRY_V130;
})(typeof window !== 'undefined' ? window : globalThis);
