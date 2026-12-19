/* TERRAVEX v159.1.0 — Field Execution Detail Engine.
 * Extends field delivery with source-module CAD, set-out references, schedules,
 * field ITP/checklists, drawing register and explicit completeness gaps.
 * Never synthesizes absent engineering design values or survey control.
 */
(function (root) {
  'use strict';
  if (!root || root.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159) return;

  const VERSION = '159.1.0';
  const MAX_JSON_BYTES = 3 * 1024 * 1024;
  const asText = v => v == null ? '' : String(v);
  const finite = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const number = (v, d = 3) => finite(v) ? Number(v).toFixed(d) : 'NOT RECORDED';
  const esc = v => asText(v).replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
  const csv = rows => '\uFEFF' + rows.map(row => row.map(v => '"' + esc(v) + '"').join(',')).join('\r\n') + '\r\n';
  const ascii = v => asText(v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/[×]/g, 'x').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E]/g, ' ').replace(/[\\{}<>\[\]`]/g, ' ').replace(/\s+/g, ' ').trim();
  const safeCall = (obj, name, args = []) => { try { return obj && typeof obj[name] === 'function' ? obj[name](...args) : null; } catch (e) { return { __error: asText(e && e.message || e) }; } };
  function stripSensitive(value, depth = 0, stack = new WeakSet()) {
    if (value == null) return value;
    if (depth > 10) return '[DEPTH_LIMIT]';
    if (typeof value === 'string') return value.length > 5000 ? value.slice(0, 5000) + ' [TRUNCATED]' : value;
    if (typeof value === 'number' && !Number.isFinite(value)) return null;
    if (typeof value !== 'object') return value;
    if (stack.has(value)) return '[CIRCULAR_REFERENCE]';
    stack.add(value);
    let out;
    if (Array.isArray(value)) {
      out = value.slice(0, 20000).map(v => stripSensitive(v, depth + 1, stack));
      if (value.length > 20000) out.push('[ARRAY_TRUNCATED:' + (value.length - 20000) + ']');
    } else {
      out = {};
      let keys = [];
      try { keys = Object.keys(value).slice(0, 20000); } catch (_) { stack.delete(value); return '[UNREADABLE_OBJECT]'; }
      for (const k of keys) {
        if (/password|secret|token|credential|private.?key|api.?key|authorization|cookie/i.test(k)) continue;
        try { out[k] = stripSensitive(value[k], depth + 1, stack); } catch (_) { out[k] = '[UNREADABLE_VALUE]'; }
      }
      if (Object.keys(value).length > 20000) out.__truncatedKeys = true;
    }
    stack.delete(value);
    return out;
  }
  function json(value) {
    const s = JSON.stringify(stripSensitive(value), null, 2) + '\n';
    if (new TextEncoder().encode(s).byteLength > MAX_JSON_BYTES) throw new Error('Field execution JSON artifact exceeded the 3 MB safety bound.');
    return s;
  }
  function csvArtifact(name, rows, source, validation = 'CSV_SERIALIZATION_PASS') {
    return { name, content: csv(rows), type: 'text/csv;charset=utf-8', source, validation };
  }
  function addOptionalJsonArtifact(artifacts, gaps, name, value, source, validation) {
    try {
      const content = json(value);
      artifacts.push({name,content,type:'application/json',source,validation});
      return true;
    } catch (error) {
      gaps.push({area:name,status:'OPTIONAL EVIDENCE OMITTED',reason:'JSON evidence could not be safely serialized: '+asText(error && error.message || error)});
      return false;
    }
  }
  function orient2d(a,b,c) { return (Number(b[0])-Number(a[0]))*(Number(c[1])-Number(a[1]))-(Number(b[1])-Number(a[1]))*(Number(c[0])-Number(a[0])); }
  function onSegment(a,b,p,eps=1e-8) {
    return Math.abs(orient2d(a,b,p)) <= eps && Number(p[0]) >= Math.min(Number(a[0]),Number(b[0]))-eps && Number(p[0]) <= Math.max(Number(a[0]),Number(b[0]))+eps && Number(p[1]) >= Math.min(Number(a[1]),Number(b[1]))-eps && Number(p[1]) <= Math.max(Number(a[1]),Number(b[1]))+eps;
  }
  function segmentsIntersect(a,b,c,d,includeTouch=true) {
    const o1=orient2d(a,b,c), o2=orient2d(a,b,d), o3=orient2d(c,d,a), o4=orient2d(c,d,b), eps=1e-8;
    if (((o1>eps&&o2 < -eps)||(o1 < -eps&&o2>eps)) && ((o3>eps&&o4 < -eps)||(o3 < -eps&&o4>eps))) return true;
    if (!includeTouch) return false;
    return (Math.abs(o1)<=eps&&onSegment(a,b,c,eps))||(Math.abs(o2)<=eps&&onSegment(a,b,d,eps))||(Math.abs(o3)<=eps&&onSegment(c,d,a,eps))||(Math.abs(o4)<=eps&&onSegment(c,d,b,eps));
  }
  function polygonIsSimple(points) {
    const n=points.length;
    for(let i=0;i<n;i++) {
      const a=points[i], b=points[(i+1)%n];
      if(Math.hypot(Number(b[0])-Number(a[0]),Number(b[1])-Number(a[1]))<1e-8) return false;
      for(let j=i+1;j<n;j++) {
        if(j===i || j===(i+1)%n || (j+1)%n===i) continue;
        if(segmentsIntersect(a,b,points[j],points[(j+1)%n],true)) return false;
      }
    }
    return true;
  }
  function validPolygon(points) {
    if (!Array.isArray(points) || points.length < 3 || points.length > 5000 || !points.every(p => Array.isArray(p) && p.length >= 2 && finite(p[0]) && finite(p[1]) && Math.abs(Number(p[0])) <= 1e7 && Math.abs(Number(p[1])) <= 1e7)) return false;
    const distinct = new Set(points.map(p => Number(p[0]).toFixed(7) + ',' + Number(p[1]).toFixed(7)));
    return distinct.size >= 3 && Math.abs(area2(points)) > 1e-7 && polygonIsSimple(points);
  }
  function pointInPolygonOrBoundary(point, polygon) {
    if(onSegment(polygon[polygon.length-1],polygon[0],point)) return true;
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
      const a=polygon[i],b=polygon[j];
      if(onSegment(a,b,point)) return true;
      const yi=Number(a[1]), yj=Number(b[1]), xi=Number(a[0]), xj=Number(b[0]);
      const crosses=((yi>Number(point[1]))!==(yj>Number(point[1]))) && (Number(point[0]) < (xj-xi)*(Number(point[1])-yi)/(yj-yi)+xi);
      if(crosses) inside=!inside;
    }
    return inside;
  }
  function footprintWithinSite(footprint, site) {
    if(!validPolygon(footprint)||!validPolygon(site)||!footprint.every(p=>pointInPolygonOrBoundary(p,site))) return false;
    for(let i=0;i<footprint.length;i++) for(let j=0;j<site.length;j++) {
      const a=footprint[i],b=footprint[(i+1)%footprint.length],c=site[j],d=site[(j+1)%site.length];
      if(segmentsIntersect(a,b,c,d,false)) return false;
    }
    return true;
  }
  function area2(points) {
    let a = 0;
    for (let i = 0; i < points.length; i++) { const p = points[i], q = points[(i + 1) % points.length]; a += Number(p[0]) * Number(q[1]) - Number(q[0]) * Number(p[1]); }
    return a / 2;
  }
  function perimeter(points) { let s = 0; for (let i = 0; i < points.length; i++) s += Math.hypot(points[(i + 1) % points.length][0] - points[i][0], points[(i + 1) % points.length][1] - points[i][1]); return s; }
  function centroid(points) {
    let x = 0, y = 0;
    for (const p of points) { x += Number(p[0]); y += Number(p[1]); }
    return [x / points.length, y / points.length];
  }
  function line(layer, a, b) {
    return `0\nLINE\n8\n${layer}\n10\n${Number(a[0]).toFixed(4)}\n20\n${Number(a[1]).toFixed(4)}\n30\n${Number(a[2] || 0).toFixed(4)}\n11\n${Number(b[0]).toFixed(4)}\n21\n${Number(b[1]).toFixed(4)}\n31\n${Number(b[2] || 0).toFixed(4)}\n`;
  }
  function text(layer, x, y, h, value, rotation = 0) {
    return `0\nTEXT\n8\n${layer}\n10\n${Number(x).toFixed(4)}\n20\n${Number(y).toFixed(4)}\n30\n0.0000\n40\n${Number(h).toFixed(4)}\n1\n${ascii(value) || ' '}\n50\n${Number(rotation).toFixed(3)}\n`;
  }
  function polyline(layer, points) {
    let out = `0\nPOLYLINE\n8\n${layer}\n66\n1\n70\n9\n10\n0\n20\n0\n30\n0\n`;
    for (const p of points) out += `0\nVERTEX\n8\n${layer}\n10\n${Number(p[0]).toFixed(4)}\n20\n${Number(p[1]).toFixed(4)}\n30\n0.0000\n70\n32\n`;
    return out + `0\nSEQEND\n8\n${layer}\n`;
  }
  function dxfHeader(ext) {
    const xs = ext.map(p => p[0]), ys = ext.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    return `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$DWGCODEPAGE\n3\nANSI_1252\n9\n$INSUNITS\n70\n6\n9\n$MEASUREMENT\n70\n1\n9\n$EXTMIN\n10\n${minX.toFixed(4)}\n20\n${minY.toFixed(4)}\n30\n0.0000\n9\n$EXTMAX\n10\n${maxX.toFixed(4)}\n20\n${maxY.toFixed(4)}\n30\n0.0000\n0\nENDSEC\n`;
  }
  function dxfTables(layers) {
    const rows = [...new Map(layers.map(x => [x[0], x])).values()];
    let s = `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLTYPE\n70\n1\n0\nLTYPE\n2\nCONTINUOUS\n70\n0\n3\nSolid line\n72\n65\n73\n0\n40\n0.0\n0\nENDTAB\n0\nTABLE\n2\nLAYER\n70\n${rows.length}\n`;
    for (const [name, color] of rows) s += `0\nLAYER\n2\n${name}\n70\n0\n62\n${color}\n6\nCONTINUOUS\n`;
    s += `0\nENDTAB\n0\nTABLE\n2\nSTYLE\n70\n1\n0\nSTYLE\n2\nSTANDARD\n70\n0\n40\n0\n41\n1\n50\n0\n71\n0\n42\n0.25\n3\ntxt.shx\n4\n\n0\nENDTAB\n0\nENDSEC\n`;
    return s;
  }
  function wrapDxf(entities, ext, layers) {
    if (!ext.length) throw new Error('No finite drawing extents were produced.');
    const content = dxfHeader(ext) + dxfTables(layers) + `0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n$Model_Space\n70\n0\n10\n0\n20\n0\n30\n0\n3\n$Model_Space\n1\n\n0\nENDBLK\n8\n0\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n` + entities + `0\nENDSEC\n0\nEOF\n`;
    validateDxf(content);
    return content;
  }
  function withExpectedDxfUnits(content, expectedUnits) {
    const raw=asText(content), s=raw.replace(/\r\n/g,'\n').replace(/\r/g,'\n');
    const expectedCode=expectedUnits==='mm'?4:expectedUnits==='m'?6:null;
    if(!expectedCode) throw new Error('Unsupported expected DXF unit metadata: '+asText(expectedUnits));
    const match=s.match(/\$INSUNITS\n70\n(-?\d+)/);
    if(match) {
      if(Number(match[1])!==expectedCode) throw new Error('DXF units conflict: source header declares '+match[1]+' but source module metadata declares '+expectedUnits+'.');
      return s;
    }
    if(!/^0\nSECTION\n2\nHEADER\n/m.test(s)) throw new Error('Cannot apply trusted unit metadata: DXF HEADER is missing.');
    const acadver=/9\n\$ACADVER\n1\n(AC1009|AC1015)\n/.exec(s);
    if(!acadver) throw new Error('Cannot apply trusted unit metadata: supported AC1009/R12 or AC1015/R2000 header is missing.');
    return s.replace(acadver[0],match=>match+'9\n$INSUNITS\n70\n'+expectedCode+'\n');
  }
  function validateDxf(content) {
    const raw=asText(content), s=raw.replace(/\r\n/g,'\n').replace(/\r/g,'\n');
    const lines=s.split('\n'); if(lines[lines.length-1]==='') lines.pop();
    if(lines.length<20 || lines.length%2!==0) throw new Error('DXF group-code/value pairs are incomplete.');
    const numericRanges=code=>((code>=10&&code<=59)||(code>=60&&code<=79)||(code>=90&&code<=99)||(code>=140&&code<=149)||(code>=160&&code<=179)||(code>=210&&code<=239));
    for(let i=0;i<lines.length;i+=2) {
      const codeText=lines[i].trim(), code=Number(codeText), value=lines[i+1];
      if(!/^[-+]?\d+$/.test(codeText)||!Number.isInteger(code)||code<0||code>1071) throw new Error('DXF contains an invalid group code at line '+(i+1)+'.');
      if(numericRanges(code) && value.trim()!=='' && !Number.isFinite(Number(value))) throw new Error('DXF contains a non-numeric value for group code '+code+' at line '+(i+2)+'.');
    }
    const unitsMatch=s.match(/\$INSUNITS\n70\n(-?\d+)/), unitsCode=unitsMatch?Number(unitsMatch[1]):null;
    const acadverMatch=s.match(/^9\n\$ACADVER\n1\n(AC1009|AC1015)$/m), acadver=acadverMatch?.[1]||null;
    if(!/^0\nSECTION\n2\nHEADER/m.test(s)||!acadver||!unitsMatch||![4,6].includes(unitsCode)||!/^0\nSECTION\n2\nENTITIES/m.test(s)||!/^0\nENDSEC\n0\nEOF\s*$/m.test(s)||/(?:^|\n)(?:NaN|Infinity|-Infinity)(?:\n|$)/.test(s)) throw new Error('Source CAD did not pass supported AC1009/R12 or AC1015/R2000 structure / explicit mm-or-m units / numeric integrity validation.');
    const entitiesSection=s.split('0\nSECTION\n2\nENTITIES\n')[1].split('0\nENDSEC')[0];
    if(!entitiesSection.trim()||!/^0\n[A-Z0-9_]+/m.test(entitiesSection)) throw new Error('DXF ENTITIES section is empty or malformed.');
    const polylines=(s.match(/^0\nPOLYLINE\n/gm)||[]).length, seqends=(s.match(/^0\nSEQEND\n/gm)||[]).length;
    if(polylines!==seqends) throw new Error('DXF POLYLINE / SEQEND record counts do not match.');
    return {bytes:new TextEncoder().encode(raw).byteLength,lines:lines.length,acadver,unitsCode,units:unitsCode===6?'m':'mm',lineEntities:(s.match(/^0\nLINE\n/gm)||[]).length,polylines,texts:(s.match(/^0\nTEXT\n/gm)||[]).length,faces:(s.match(/^0\n3DFACE\n/gm)||[]).length};
  }
  function dimensionEdge(entities, ext, poly, label, index, off, sign) {
    const a = poly[index], b = poly[(index + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    const orient = area2(poly) >= 0 ? 1 : -1;
    const nx = (orient > 0 ? dy : -dy) / len * sign;
    const ny = (orient > 0 ? -dx : dx) / len * sign;
    const p1 = [a[0] + nx * off, a[1] + ny * off], p2 = [b[0] + nx * off, b[1] + ny * off];
    entities.push(line('DIMENSION', [a[0] + nx * .08, a[1] + ny * .08], p1), line('DIMENSION', [b[0] + nx * .08, b[1] + ny * .08], p2), line('DIMENSION', p1, p2));
    const tick = Math.min(.22, Math.max(.08, len * .025));
    for (const p of [p1, p2]) entities.push(line('DIMENSION', [p[0] - tick * .5, p[1] - tick * .5], [p[0] + tick * .5, p[1] + tick * .5]));
    const mid = [(p1[0] + p2[0]) / 2 + nx * .12, (p1[1] + p2[1]) / 2 + ny * .12];
    let angle = Math.atan2(dy, dx) * 180 / Math.PI; if (angle > 90) angle -= 180; if (angle < -90) angle += 180;
    entities.push(text('DIMENSION_TEXT', mid[0], mid[1], Math.min(.42, Math.max(.16, len * .022)), `${label} ${len.toFixed(3)} m`, angle));
    ext.push(p1, p2);
  }
  function buildSettingOut(canonical, latest) {
    const g = canonical.geometry || {}, site = g.siteBoundary, foot = g.buildingFootprint;
    if (!canonical.valid || !validPolygon(site) || !validPolygon(foot) || !footprintWithinSite(foot, site)) return null;
    if (latest && latest.plotGeometrySpecified === false) return null;
    const all = site.concat(foot), xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
    const ext = all.map(p => [p[0], p[1], 0]), ents = [];
    ents.push(text('TITLE', Math.min(...xs), Math.max(...ys) + span * .22, Math.max(.25, span * .025), 'TERRAVEX FIELD REFERENCE - SITE / BUILDING SETOUT - LOCAL XY - METRES'));
    ents.push(text('WARNING', Math.min(...xs), Math.max(...ys) + span * .16, Math.max(.18, span * .015), `SOURCE BASIS ${canonical.sourceBasis} - NOT A SURVEY CONTROL NETWORK - DO NOT SET OUT UNTIL SURVEY CONFIRMED`));
    ents.push(polyline('SITE_BOUNDARY', site), polyline('BUILDING_FOOTPRINT', foot));
    const vertex = (poly, prefix, layer) => {
      poly.forEach((p, i) => {
        const tag = prefix + String(i + 1).padStart(2, '0'), arm = Math.max(.12, Math.min(.45, span * .008));
        ents.push(line(layer, [p[0] - arm, p[1]], [p[0] + arm, p[1]]), line(layer, [p[0], p[1] - arm], [p[0], p[1] + arm]));
        ents.push(text('POINT_LABEL', p[0] + arm * 1.3, p[1] + arm * 1.3, Math.max(.15, Math.min(.32, span * .01)), tag));
        ext.push([p[0] + arm * 1.3, p[1] + arm * 1.3, 0]);
      });
    };
    vertex(site, 'S', 'SITE_POINT'); vertex(foot, 'F', 'FOOTPRINT_POINT');
    const dimOff = Math.max(.65, Math.min(2.5, span * .055));
    site.forEach((_, i) => dimensionEdge(ents, ext, site, 'SITE S' + String(i + 1).padStart(2, '0') + '-S' + String((i + 1) % site.length + 1).padStart(2, '0'), i, dimOff, 1));
    foot.forEach((_, i) => dimensionEdge(ents, ext, foot, 'FOOTPRINT F' + String(i + 1).padStart(2, '0') + '-F' + String((i + 1) % foot.length + 1).padStart(2, '0'), i, dimOff * .62, -1));
    const sx = Math.max(...xs) + span * .15, sy = Math.max(...ys), row = Math.max(.22, Math.min(.42, span * .012));
    ents.push(text('SCHEDULE', sx, sy, row, 'SITE / FOOTPRINT LOCAL COORDINATE SCHEDULE'));
    let y = sy - row * 1.5;
    [['SITE', site], ['FOOTPRINT', foot]].forEach(([name, poly]) => {
      ents.push(text('SCHEDULE', sx, y, row * .9, name + ' VERTICES')); y -= row * 1.25;
      poly.forEach((p, i) => { ents.push(text('SCHEDULE', sx, y, row * .78, `${name[0]}${String(i + 1).padStart(2, '0')}  X=${Number(p[0]).toFixed(3)} m  Y=${Number(p[1]).toFixed(3)} m`)); y -= row; });
      ents.push(text('SCHEDULE', sx, y, row * .78, `${name} PERIMETER ${perimeter(poly).toFixed(3)} m`)); y -= row * 1.6;
    });
    ents.push(text('WARNING', Math.min(...xs), Math.min(...ys) - span * .19, row, 'NORTH / BEARING / CRS / BENCHMARK / LEGAL BOUNDARY NOT PROVIDED BY THIS LOCAL MODEL'));
    ext.push([sx + span * .55, sy + row, 0], [Math.min(...xs), Math.min(...ys) - span * .2, 0], [Math.min(...xs), Math.max(...ys) + span * .25, 0]);
    const layers = [['0', 7], ['SITE_BOUNDARY', 8], ['BUILDING_FOOTPRINT', 4], ['SITE_POINT', 3], ['FOOTPRINT_POINT', 5], ['DIMENSION', 2], ['DIMENSION_TEXT', 2], ['POINT_LABEL', 6], ['TITLE', 5], ['WARNING', 1], ['SCHEDULE', 7]];
    return {content: wrapDxf(ents.join(''), ext, layers), sourceBasis: canonical.sourceBasis, siteVertices: site.length, footprintVertices: foot.length, sitePerimeterM: perimeter(site), footprintPerimeterM: perimeter(foot)};
  }
  function snapshotMatchesFloorModule(snapshot, floorSnapshot) {
    const m = floorSnapshot && floorSnapshot.model, s = snapshot && snapshot.model;
    if (!m || !s) return false;
    for (const key of ['createdAt','modelRevision','revision']) {
      const mv=m[key], sv=s[key];
      if ((mv != null || sv != null) && asText(mv || '') !== asText(sv || '')) return false;
    }
    const moduleProject=asText(m.projectId || m.id || ''), snapshotProject=asText(s.projectId || snapshot.projectId || s.id || '');
    if (moduleProject && snapshotProject && moduleProject !== snapshotProject) return false;
    return Number(m.floors) === Number(s.floors) && Math.abs(Number(m.floorHeight) - Number(s.floorHeightM)) < 1e-7 && asText(m.projectTitle) === asText(s.projectTitle);
  }
  function moduleError(result) { return result && result.__error ? result.__error : ''; }
  function structuralInputFingerprint(model) {
    if (!model || !Array.isArray(model.nodes) || !Array.isArray(model.members)) return '';
    const combos = Array.isArray(model.combos) && model.combos.length ? model.combos : [
      {id:'C1',name:'1.0D',D:1,L:0,W:0},
      {id:'C2',name:'1.2D + 1.6L',D:1.2,L:1.6,W:0},
      {id:'C3',name:'1.2D + 1.0L + 0.5W',D:1.2,L:1,W:.5}
    ];
    const projection = {
      title: asText(model.title),
      nodes: model.nodes.map(n => ({id:asText(n.id),x:Number(n.x),y:Number(n.y),support:asText(n.support||'free'),loads:(n.loads||[]).map(l=>({case:asText(l.case),fx:Number(l.fx??0),fy:Number(l.fy??0),mz:Number(l.mz??0)}))})),
      members: model.members.map(m => ({id:asText(m.id),ni:asText(m.ni),nj:asText(m.nj),E_GPa:Number(m.E_GPa),A_mm2:Number(m.A_mm2),I_mm4:Number(m.I_mm4),depth_mm:Number(m.depth_mm),udl:{D:Number(m.udl?.D??0),L:Number(m.udl?.L??0),W:Number(m.udl?.W??0)},pointLoads:(m.pointLoads||[]).map(p=>({case:asText(p.case),P:Number(p.P),ratio:Number(p.ratio)}))})),
      combos: combos.map(c=>({id:asText(c.id),name:asText(c.name),D:Number(c.D??0),L:Number(c.L??0),W:Number(c.W??0)}))
    };
    return JSON.stringify(projection);
  }
  function rowsForStructuralModel() {
    const api = root.TERRAVEX_STRUCTURAL_ANALYSIS_V92;
    const model = safeCall(api, 'getModel'), report = safeCall(api, 'getReport');
    if (!model || !Array.isArray(model.nodes) || !Array.isArray(model.members) || !report) return {available:false, reason:'No successfully analysed project structural model is currently available.', model:null, report:null};
    const title = asText(model.title).toLowerCase();
    if (/simply supported beam.*verification example|default demo/i.test(title)) return {available:false, reason:'The V92 default verification demo is excluded from project delivery.', model:null, report:null};
    const reportModel = report.model;
    const reportMatches = !!reportModel && asText(reportModel.title) === asText(model.title) && Number(reportModel.nodeCount) === model.nodes.length && Number(reportModel.memberCount) === model.members.length && Array.isArray(report.results) && report.results.length > 0 && structuralInputFingerprint(reportModel) === structuralInputFingerprint(model);
    if (!reportMatches) return {available:false, reason:'Structural analysis report is absent, empty or does not match the current node/member model; regenerate the analysis before export.', model:null, report:null};
    const nodeIds = new Set(model.nodes.map(n => String(n.id)));
    const memberIds = new Set(model.members.map(m => String(m.id)));
    const coordinatesValid = model.nodes.every(n => n.id != null && finite(n.x) && finite(n.y) && Math.abs(Number(n.x)) <= 1e7 && Math.abs(Number(n.y)) <= 1e7 && Array.isArray(n.loads || []) && (n.loads || []).every(l => finite(l.fx ?? 0) && finite(l.fy ?? 0) && finite(l.mz ?? 0)));
    const uniqueNodes = nodeIds.size === model.nodes.length && !nodeIds.has('undefined') && !nodeIds.has('');
    const uniqueMembers = memberIds.size === model.members.length && !memberIds.has('undefined') && !memberIds.has('');
    const nodeById = new Map(model.nodes.map(n => [String(n.id),n]));
    const membersValid = model.members.every(m => {
      if (m.id == null || !nodeIds.has(String(m.ni)) || !nodeIds.has(String(m.nj)) || String(m.ni) === String(m.nj)) return false;
      const ni=nodeById.get(String(m.ni)), nj=nodeById.get(String(m.nj));
      if (!ni || !nj || Math.hypot(Number(nj.x)-Number(ni.x),Number(nj.y)-Number(ni.y)) < 1e-8) return false;
      if (![m.E_GPa,m.A_mm2,m.I_mm4].every(finite) || Number(m.E_GPa)<=0 || Number(m.A_mm2)<=0 || Number(m.I_mm4)<=0) return false;
      if (m.depth_mm != null && (!finite(m.depth_mm) || Number(m.depth_mm)<=0)) return false;
      if (m.udl && !['D','L','W'].every(k=>finite(m.udl[k] ?? 0))) return false;
      if (!Array.isArray(m.pointLoads || []) || (m.pointLoads || []).some(l=>!finite(l.P)||!finite(l.ratio)||Number(l.ratio)<0||Number(l.ratio)>1)) return false;
      return true;
    });
    const valid = coordinatesValid && uniqueNodes && uniqueMembers && model.nodes.length >= 2 && model.members.length > 0 && membersValid;
    if (!valid) return {available:false, reason:'Structural model coordinates, unique IDs, positive member properties, load values, member lengths or connectivity are invalid / incomplete.', model:null, report:null};
    return {available:true, model:stripSensitive(model), report:stripSensitive(report), reason:'User / project structural model with a matching successful analysis report. It is a 2D frame reference, not a full-building design check.'};
  }
  function buildFrameDxf(model) {
    const nodes = model.nodes || [], members = model.members || [];
    const ext = [], ents = [];
    const minX = Math.min(...nodes.map(n => Number(n.x))), maxX = Math.max(...nodes.map(n => Number(n.x))), minY = Math.min(...nodes.map(n => Number(n.y))), maxY = Math.max(...nodes.map(n => Number(n.y)));
    const span = Math.max(maxX - minX, maxY - minY, 1), h = Math.max(.08, Math.min(.22, span * .012));
    ents.push(text('TITLE', minX, maxY + span * .16, h * 1.5, 'TERRAVEX STRUCTURAL V92 - USER MODEL - 2D FRAME REFERENCE - NOT FULL BUILDING DESIGN'));
    members.forEach(m => {
      const ni = nodes.find(n => String(n.id) === String(m.ni)), nj = nodes.find(n => String(n.id) === String(m.nj));
      if (!ni || !nj) return;
      ents.push(line('MEMBER', [ni.x, ni.y], [nj.x, nj.y]));
      const mx = (Number(ni.x) + Number(nj.x)) / 2, my = (Number(ni.y) + Number(nj.y)) / 2;
      ents.push(text('MEMBER_LABEL', mx, my + h, h, String(m.id) + '  L=' + Math.hypot(nj.x-ni.x,nj.y-ni.y).toFixed(3) + 'm'));
      ext.push([ni.x, ni.y, 0], [nj.x, nj.y, 0]);
    });
    nodes.forEach(n => {
      const x = Number(n.x), y = Number(n.y), r = Math.max(.10, span * .008);
      ents.push(line('NODE', [x-r,y], [x+r,y]), line('NODE', [x,y-r], [x,y+r]), text('NODE_LABEL', x+r, y+r, h, String(n.id) + ' [' + String(n.support || 'free').toUpperCase() + ']'));
      if (n.support && n.support !== 'free') { ents.push(line('SUPPORT', [x-r*1.2,y-r*1.4], [x+r*1.2,y-r*1.4]), line('SUPPORT', [x-r*1.2,y-r*1.4], [x,y-r*2.5]), line('SUPPORT', [x+r*1.2,y-r*1.4], [x,y-r*2.5])); }
      (n.loads || []).forEach(load => { const label = `${load.case}: Fx ${number(load.fx,2)} kN / Fy ${number(load.fy,2)} kN / Mz ${number(load.mz,2)} kN.m`; ents.push(text('LOAD_LABEL', x + r * 2, y + r * 2, h * .8, label)); });
      ext.push([x-r*2,y-r*3,0],[x+r*4,y+r*4,0]);
    });
    ext.push([minX,minY,0],[maxX+span*.65,maxY+span*.2,0]);
    const layers = [['0',7],['MEMBER',4],['MEMBER_LABEL',4],['NODE',3],['NODE_LABEL',3],['SUPPORT',6],['LOAD_LABEL',1],['TITLE',5]];
    return wrapDxf(ents.join(''), ext, layers);
  }
  function objectCsv(prefix, obj, rows) {
    if (obj && typeof obj === 'object') {
      const flatten = (value, path) => {
        if (value == null || typeof value !== 'object') rows.push([prefix, path, value == null ? '' : value]);
        else if (Array.isArray(value)) value.forEach((v,i)=>flatten(v,path+'['+(i+1)+']'));
        else Object.entries(value).forEach(([k,v])=>{ if(!/password|secret|token|credential|private.?key|api.?key/i.test(k)) flatten(v,path?path+'.'+k:k); });
      };
      flatten(obj, '');
    }
  }
  function build(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.fields)) throw new Error('v159 requires the current captured field-design snapshot.');
    const artifacts = [], drawings = [], gaps = [], status = {settingOut:'NOT GENERATED', floorPlans:'NOT GENERATED', model3D:'NOT GENERATED', reinforcement:'NOT AVAILABLE', structuralFrame:'NOT AVAILABLE', liveOpeningGeometry:'NOT VERIFIED'};
    const studio = root.TERRAVEX_ENGINEERING_STUDIO;
    const latest = safeCall(studio, 'getLatest');
    const canonical = latest ? safeCall(studio, 'getUnifiedProjectModel', [latest]) : null;
    const canonicalOk = canonical && canonical.valid === true && canonical.geometry && validPolygon(canonical.geometry.buildingFootprint) && validPolygon(canonical.geometry.siteBoundary);

    // SITE / BUILDING SET-OUT REFERENCE: local model geometry only, never survey control.
    if (canonicalOk && latest.plotGeometrySpecified !== false) {
      try {
        const setout = buildSettingOut(canonical, latest);
        if (setout) {
          artifacts.push({name:'06-FIELD-EXECUTION/01-SITE-BUILDING-SET-OUT-LOCAL-XY-R12-METRES.dxf',content:setout.content,type:'application/dxf',source:'TERRAVEX_ENGINEERING_STUDIO.getUnifiedProjectModel() current canonical geometry',validation:'AC1009_R12_METRES · VERTEX_MARKS · EDGE_DIMENSIONS · LOCAL_XY_ONLY · NOT_SURVEY_CONTROL'});
          status.settingOut = 'GENERATED · ' + canonical.sourceBasis + ' · SURVEY VALIDATION REQUIRED';
          drawings.push({drawingNo:'TVX-FE-100',title:'Site / building set-out local XY reference',file:'06-FIELD-EXECUTION/01-SITE-BUILDING-SET-OUT-LOCAL-XY-R12-METRES.dxf',status:'REFERENCE ONLY',source:canonical.sourceBasis,unit:'m'});
        } else gaps.push({area:'Site / building set-out',status:'BLOCKED / INVALID GEOMETRY',reason:'Building footprint must be a simple, non-self-intersecting polygon fully contained inside the declared site boundary.'});
      } catch (e) { gaps.push({area:'Site / building set-out DXF',status:'GENERATION FAILED',reason:asText(e.message||e)}); }
    } else gaps.push({area:'Site / building set-out',status:'BLOCKED / NOT AVAILABLE',reason:canonical && canonical.sourceBasis==='NO-GEOMETRY-PROXY'?'Project has no actual plot / footprint geometry; no set-out drawing is produced.':canonical && canonical.geometry && validPolygon(canonical.geometry.siteBoundary) && validPolygon(canonical.geometry.buildingFootprint) && !footprintWithinSite(canonical.geometry.buildingFootprint,canonical.geometry.siteBoundary)?'Building footprint crosses or lies outside the declared site boundary; correct geometry before set-out export.':'Valid current canonical site and building polygons are unavailable.'});

    // Floor-coordination module has the richest genuine floor geometry available in this baseline.
    const floorApi = root.TERRAVEX_BUILDING_FLOOR_COORDINATION_V111;
    if (floorApi) {
      const fs = safeCall(floorApi, 'getSnapshot');
      if (moduleError(fs)) gaps.push({area:'All-floor coordination CAD',status:'GENERATION FAILED',reason:moduleError(fs)});
      else if (snapshotMatchesFloorModule(snapshot, fs)) {
        const targetFloors = Math.max(1, Math.min(100, Math.floor(Number(snapshot.model && snapshot.model.floors) || 1)));
        const floorRows = [['Floor index','Label','Role','Room programme','Room name','Area (m2)','Elevation (m)','Room geometry status']];
        (fs.floors || []).forEach(f => {
          if (!(f.rooms || []).length) floorRows.push([f.index, f.label, f.role, f.roomModel, 'NO ROOM PROGRAMME', '', f.elevationM, 'NOT RECORDED']);
          (f.rooms || []).forEach(r => floorRows.push([f.index, f.label, f.role, f.roomModel, r.name, r.areaM2, f.elevationM, f.scheduleAvailable ? 'ROOM PROGRAMME INPUT' : 'FLOOR PROGRAM NOT CURRENT / NOT AVAILABLE']));
        });
        artifacts.push(csvArtifact('03-SCHEDULES/FLOOR-BY-FLOOR-ROOM-PROGRAMME-v159.csv', floorRows, 'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getSnapshot() current floor/room schedule'));
        const audit = safeCall(floorApi, 'floorAudit');
        if (audit && !moduleError(audit)) addOptionalJsonArtifact(artifacts,gaps,'05-ENGINEERING-EVIDENCE/FLOOR-GEOMETRY-AUDIT-v111.json',audit,'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.floorAudit()','SOURCE_FLOOR_GEOMETRY_AUDIT');
        const bundle = safeCall(floorApi, 'getRoomGeometryBundle');
        if (bundle && !moduleError(bundle)) addOptionalJsonArtifact(artifacts,gaps,'05-ENGINEERING-EVIDENCE/ROOM-GEOMETRY-BUNDLE-v111.json',bundle,'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.getRoomGeometryBundle()','ROOM_ZONE_GEOMETRY_AND_PROGRAM_STATUS · SCHEMATIC_LIMITATIONS_RETAINED');
        const plans = safeCall(floorApi, 'buildAllFloorPlansDXF');
        const planContent = plans && plans.content;
        if (typeof planContent === 'string') {
          try {
            const normalizedPlan = withExpectedDxfUnits(planContent,'m');
            const auditPlan = validateDxf(normalizedPlan);
            artifacts.push({name:'06-FIELD-EXECUTION/02-ALL-FLOOR-PLANS-COORDINATION-R12-METRES.dxf',content:normalizedPlan,type:'application/dxf',source:'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAllFloorPlansDXF()',validation:'AC1009_R12_METRES · '+auditPlan.polylines+' POLYLINES · '+auditPlan.texts+' TEXTS · SCHEMATIC_ROOM_COORDINATION'});
            const complete = (fs.floors || []).length === targetFloors;
            status.floorPlans = 'GENERATED · ' + (fs.floors || []).length + '/' + targetFloors + ' model storeys' + (complete ? '' : ' · PARTIAL; FLOOR MODULE LIMIT / MISMATCH');
            drawings.push({drawingNo:'TVX-FE-110',title:'All-floor 2D coordination plan',file:'06-FIELD-EXECUTION/02-ALL-FLOOR-PLANS-COORDINATION-R12-METRES.dxf',status:complete?'COORDINATION / SCHEMATIC':'PARTIAL COORDINATION',source:'V111',unit:'m'});
            if (!complete) gaps.push({area:'All-floor plan coverage',status:'PARTIAL',reason:`Floor module returned ${(fs.floors || []).length} floors while the project model declares ${targetFloors}.`});
          } catch (e) { gaps.push({area:'All-floor 2D plan DXF',status:'INVALID SOURCE DXF',reason:asText(e.message||e)}); status.floorPlans='BLOCKED · SOURCE DXF FAILED VALIDATION'; }
        } else gaps.push({area:'All-floor 2D plan DXF',status:'NOT GENERATED',reason:'V111 did not return DXF content.'});
        const exploded = safeCall(floorApi, 'buildMainBuildingDXF');
        if (exploded && typeof exploded.content === 'string') {
          try {
            const normalizedExploded = withExpectedDxfUnits(exploded.content,'m');
            const a = validateDxf(normalizedExploded);
            artifacts.push({name:'06-FIELD-EXECUTION/03-BUILDING-EXPLODED-3D-COORDINATION-R12-METRES.dxf',content:normalizedExploded,type:'application/dxf',source:'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildMainBuildingDXF()',validation:'AC1009_R12_METRES · '+a.faces+' 3DFACE · '+a.lineEntities+' LINE · SCHEMATIC_3D_COORDINATION'});
            status.model3D = 'GENERATED · EXPLODED LEVELS';
            drawings.push({drawingNo:'TVX-FE-120',title:'Exploded 3D building level coordination model',file:'06-FIELD-EXECUTION/03-BUILDING-EXPLODED-3D-COORDINATION-R12-METRES.dxf',status:'3D COORDINATION ONLY',source:'V111',unit:'m'});
          } catch (e) { gaps.push({area:'Exploded 3D model DXF',status:'INVALID SOURCE DXF',reason:asText(e.message||e)}); }
        } else gaps.push({area:'Exploded 3D model DXF',status:'NOT GENERATED',reason:moduleError(exploded)||'V111 did not return a content string.'});
        const assembled = safeCall(floorApi, 'buildAssembledBuildingDXF');
        if (assembled && typeof assembled.content === 'string') {
          try {
            const normalizedAssembled = withExpectedDxfUnits(assembled.content,'m');
            const a = validateDxf(normalizedAssembled);
            artifacts.push({name:'06-FIELD-EXECUTION/04-BUILDING-ASSEMBLED-3D-COORDINATION-R12-METRES.dxf',content:normalizedAssembled,type:'application/dxf',source:'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111.buildAssembledBuildingDXF()',validation:'AC1009_R12_METRES · '+a.faces+' 3DFACE · ASSEMBLED_TRUE_Z · SCHEMATIC_3D'});
            drawings.push({drawingNo:'TVX-FE-121',title:'Assembled 3D building true-Z coordination model',file:'06-FIELD-EXECUTION/04-BUILDING-ASSEMBLED-3D-COORDINATION-R12-METRES.dxf',status:'3D COORDINATION ONLY',source:'V111',unit:'m'});
          } catch (e) { gaps.push({area:'Assembled 3D model DXF',status:'INVALID SOURCE DXF',reason:asText(e.message||e)}); }
        } else gaps.push({area:'Assembled 3D model DXF',status:'NOT GENERATED',reason:moduleError(assembled)||'V111 did not return a content string.'});
      } else gaps.push({area:'All-floor coordination CAD',status:'BLOCKED · SOURCE REVISION MISMATCH',reason:'The floor coordination module model does not match the current captured Section 01 model. Recalculate and regenerate.'});
    } else gaps.push({area:'All-floor coordination CAD',status:'MODULE UNAVAILABLE',reason:'TERRAVEX_BUILDING_FLOOR_COORDINATION_V111 is not loaded.'});

    // Current linked reinforcement CAD only. Standalone/stale packages are not mixed with this building.
    const rebar = root.TERRAVEX_REINFORCEMENT_STUDIO;
    if (rebar) {
      const pkg = safeCall(rebar, 'getPackage');
      const sig = safeCall(rebar, 'getModelSignature');
      const selected = root.TERRAVEX_ACTIVE_CATALOG_DESIGN || null;
      const linked = pkg && pkg.linkedMainDesign && selected && pkg.linkedMainDesign.id === selected.id;
      const current = pkg && pkg.sourceModelSignature && sig && pkg.sourceModelSignature === sig;
      if (pkg && current && linked) {
        const cad = safeCall(rebar, 'getCadOutputsForDesign', [selected]);
        if (cad && cad.twoD && cad.threeD && typeof cad.twoD.content === 'string' && typeof cad.threeD.content === 'string') {
          const rebar2D = withExpectedDxfUnits(cad.twoD.content,cad.twoD.units || 'mm');
          const rebar3D = withExpectedDxfUnits(cad.threeD.content,cad.threeD.units || 'mm');
          validateDxf(rebar2D); validateDxf(rebar3D);
          artifacts.push({name:'06-FIELD-EXECUTION/05-LINKED-REINFORCEMENT-MEMBER-DETAIL-2D-R12-MM.dxf',content:rebar2D,type:'application/dxf',source:'TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(current selected design)',validation:'CURRENT MODEL SIGNATURE · SELECTED DESIGN LINK · MEMBER-SPECIFIC GEOMETRY/BBS ONLY'});
          artifacts.push({name:'06-FIELD-EXECUTION/06-LINKED-REINFORCEMENT-MEMBER-DETAIL-3D-CENTRELINE-R12-MM.dxf',content:rebar3D,type:'application/dxf',source:'TERRAVEX_REINFORCEMENT_STUDIO.getCadOutputsForDesign(current selected design)',validation:'CURRENT MODEL SIGNATURE · 3D CENTRELINE WIREFRAME · NOT SOLID BENT BARS'});
          const html = safeCall(rebar, 'buildReportHtml');
          if (typeof html === 'string' && html.length > 100) artifacts.push({name:'04-REPORTS/LINKED-REINFORCEMENT-MEMBER-DETAIL-REPORT.html',content:html,type:'text/html;charset=utf-8',source:'Current linked reinforcement package report',validation:'HTML_REPORT_PRESENT'});
          status.reinforcement = 'GENERATED · CURRENT MODEL SIGNATURE · LINKED MEMBER ONLY';
          drawings.push({drawingNo:'TVX-FE-200',title:'Linked member reinforcement 2D detail',file:'06-FIELD-EXECUTION/05-LINKED-REINFORCEMENT-MEMBER-DETAIL-2D-R12-MM.dxf',status:'GEOMETRY / BBS ONLY · NOT STRUCTURAL DESIGN APPROVAL',source:'Reinforcement Studio',unit:'mm'});
        } else gaps.push({area:'Linked reinforcement CAD',status:'LINK PRESENT · DXF NOT RETURNED',reason:moduleError(cad)||'No valid member-specific DXF content was returned.'});
      } else gaps.push({area:'Member-specific reinforcement detail',status:'NOT INCLUDED',reason:!pkg?'No current reinforcement package.':!current?'Reinforcement source model signature is stale or cannot be verified.':!selected?'No active catalog design selected.':'Reinforcement package is not linked to the currently selected building design.'});
    } else gaps.push({area:'Member-specific reinforcement detail',status:'MODULE UNAVAILABLE',reason:'Reinforcement Studio is not loaded.'});

    // Structural reference drawing only when the user model has a current successful analysis.
    const structural = rowsForStructuralModel();
    const structuralRows = [['Record type','ID','From node','To node','X (m)','Y (m)','Support','E (GPa)','A (mm2)','I (mm4)','Depth (mm)','Load / property summary']];
    if (structural.available) {
      const sm = structural.model;
      sm.nodes.forEach(n => structuralRows.push(['NODE',n.id,'','',n.x,n.y,n.support,'','','','',(n.loads||[]).map(l=>`${l.case}:Fx=${l.fx};Fy=${l.fy};Mz=${l.mz}`).join(' | ')]));
      sm.members.forEach(m => structuralRows.push(['MEMBER',m.id,m.ni,m.nj,'','','',m.E_GPa,m.A_mm2,m.I_mm4,m.depth_mm,`UDL D/L/W=${m.udl?.D}/${m.udl?.L}/${m.udl?.W}`]));
      const frame = buildFrameDxf(sm); validateDxf(frame);
      artifacts.push({name:'06-FIELD-EXECUTION/07-USER-STRUCTURAL-2D-FRAME-REFERENCE-R12-METRES.dxf',content:frame,type:'application/dxf',source:'TERRAVEX_STRUCTURAL_ANALYSIS_V92 current non-demo model + successful report',validation:'USER-DEFINED 2D FRAME CENTRELINES / NODES / SUPPORTS · PRELIMINARY ONLY'});
      addOptionalJsonArtifact(artifacts,gaps,'05-ENGINEERING-EVIDENCE/USER-STRUCTURAL-ANALYSIS-REPORT-v92.json',structural.report,'TERRAVEX_STRUCTURAL_ANALYSIS_V92.getReport() current report','2D_LINEAR_ELASTIC_FRAME_ANALYSIS_NOT_CONSTRUCTION_APPROVAL');
      status.structuralFrame = 'GENERATED · CURRENT USER MODEL / ANALYSIS REPORT · 2D FRAME ONLY';
      drawings.push({drawingNo:'TVX-FE-300',title:'User-defined 2D structural analysis frame reference',file:'06-FIELD-EXECUTION/07-USER-STRUCTURAL-2D-FRAME-REFERENCE-R12-METRES.dxf',status:'PRELIMINARY ANALYSIS REFERENCE ONLY',source:'V92',unit:'m'});
    } else gaps.push({area:'Project structural frame member drawing',status:'NOT INCLUDED',reason:structural.reason});
    artifacts.push(csvArtifact('03-SCHEDULES/STRUCTURAL-NODE-MEMBER-INPUT-REGISTER-v159.csv', structuralRows, 'TERRAVEX_STRUCTURAL_ANALYSIS_V92 current user model; default demo excluded'));

    // Geometry schedule from the live monitor only when its canonical revision link passes.
    const view = safeCall(root.TERRAVEX_LIVE_3D_MONITOR, 'getViewGeometry');
    const liveLinked = canonicalOk && view && view.unifiedModelRevision === canonical.revision && view.unifiedModelGeometryLink && view.unifiedModelGeometryLink.status === 'PASS';
    const windowRows = [['Opening type','Index','Edge index','Width (m)','Height (m)','Sill (m)','Head (m)','Style','Source status']];
    if (liveLinked && Array.isArray(view.windowGeometrySchedule)) {
      view.windowGeometrySchedule.forEach((w,i)=>windowRows.push(['WINDOW',i+1,w.edgeIndex ?? '',w.widthM ?? '',w.heightM ?? '',w.sillM ?? '',w.headM ?? '',w.style ?? '', 'LIVE 3D GEOMETRY LINK PASS · VERIFY DETAIL / ROOM LOCATION']));
      status.liveOpeningGeometry = 'WINDOW GEOMETRY LINKED · DOOR / STAIR DETAILS SEPARATELY REVIEW';
    } else {
      windowRows.push(['WINDOW','','','','','','','','NOT GENERATED / LIVE MODEL LINK NOT VERIFIED']);
      status.liveOpeningGeometry = 'NOT VERIFIED';
      gaps.push({area:'Door / window exact geometry schedule',status:'NOT GENERATED OR NOT VERIFIED',reason:'The live monitor geometry is not confirmed against the current canonical model revision, or it exposes no window geometry schedule. Do not treat catalogue concept openings as approved opening set-out.'});
    }
    artifacts.push(csvArtifact('03-SCHEDULES/LIVE-MODEL-WINDOW-GEOMETRY-SCHEDULE-v159.csv', windowRows, 'Live 3D monitor windowGeometrySchedule only when canonical geometry link status is PASS'));
    const architecturalElements = {doorGeometryAudit:liveLinked?view.doorGeometryAudit||null:null,stairPlacement:liveLinked?view.stairPlacement||null:null,structuralGridStatus:liveLinked?view.structuralGridStatus||'NOT REPORTED':'NOT VERIFIED',structuralGridSource:liveLinked?view.structuralGridSource||'NOT REPORTED':'NOT VERIFIED',unifiedModelRevision:canonical && canonical.revision || null,liveModelLink:liveLinked?'PASS':'NOT VERIFIED',limitation:'A geometry audit or placement summary is not a room-by-room door/stair construction schedule unless explicit coordinates, dimensions and approved details are supplied.'};
    addOptionalJsonArtifact(artifacts,gaps,'05-ENGINEERING-EVIDENCE/ARCHITECTURAL-OPENING-STAIR-GRID-AUDIT-v159.json',architecturalElements,'Live 3D monitor geometry only when linked to the current canonical revision','SOURCE_AUDIT_ONLY · MISSING_SPATIAL_DETAILS_REMAIN_GAPS');

    // Field-ready checklist templates: project-specific criteria remain blank/approval-controlled.
    const itp = [
      ['Pre-construction','Approved drawing / revision check','Confirm latest approved discipline drawings and superseded revisions are removed from site','Approved drawing register / transmittal','Responsible discipline lead','Insert contract / project requirement','NOT CONFIGURED · HOLD BEFORE WORK'],
      ['Survey / setting out','Survey control verification','Confirm horizontal CRS, benchmark, control point coordinates and closure before setting out','Survey report / control point record','Licensed surveyor / engineer','Approved survey method and tolerance','NOT CONFIGURED · HOLD BEFORE SETOUT'],
      ['Earthworks','Excavation formation inspection','Confirm excavation extent, level, stability, dewatering and founding stratum against approved geotechnical design','Inspection request / survey levels / geotechnical acceptance','Geotechnical / site engineer','Approved geotechnical report and method statement','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Foundation','Foundation pre-pour inspection','Verify location, dimensions, founding level, formwork, reinforcement, cover, inserts and cleanliness against approved drawings','Pre-pour checklist / photos / rebar inspection','Structural engineer / QAQC','Latest approved structural drawing and ITP','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Concrete','Concrete delivery and placement','Verify approved mix, delivery tickets, fresh concrete tests, placement and curing records','Batch tickets / test results / pour card / curing log','QAQC / materials engineer','Approved concrete specification and test method','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Structure','Member / connection inspection','Verify member identity, geometry, reinforcement / connection details, tolerances and inspection hold points','Member checklist / inspection record / NCR if required','Structural engineer / QAQC','Approved structural drawings and specifications','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['MEP rough-in','Concealed services inspection','Verify routed services, supports, sleeves, penetrations, access and coordination before concealment','Coordinated shop drawings / test record / photos','MEP engineer / QAQC','Approved MEP shop drawings and method','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Waterproofing','Substrate and membrane test','Verify substrate preparation, system, termination, protection and specified water test before covering','Manufacturer records / inspection / test record','Architect / QAQC','Approved waterproofing specification','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Finishes','Sample and finish acceptance','Verify approved mock-up, material batch, substrate, workmanship and room/area traceability','Material approval / sample sign-off / area checklist','Architect / QAQC','Approved finish schedule and sample','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Commissioning','System test and commissioning','Record functional tests for each applicable system and resolve defects before handover','Commissioning sheets / certificates / test results','System specialist / client representative','Approved commissioning plan and acceptance criteria','NOT CONFIGURED · PROJECT DEPENDENT'],
      ['Handover','Asset / O&M / as-built closeout','Confirm asset tags, warranties, O&M manuals, training, spares and as-built revisions','Asset register / O&M index / handover certificate','Project manager / FM lead','Contract handover requirements','NOT CONFIGURED · PROJECT DEPENDENT']
    ];
    artifacts.push(csvArtifact('06-FIELD-EXECUTION/FIELD-INSPECTION-TEST-PLAN-HOLDPOINT-TEMPLATE-v159.csv', [['Phase','Hold point','Field inspection detail','Required evidence','Suggested responsible role','Acceptance basis to be filled from project documents','Current status'], ...itp], 'TERRAVEX v159 generic ITP starter template; project applicability and criteria intentionally blank'));
    const sequence = [
      ['01','Pre-start','Confirm contract scope, approved design basis, permits, latest drawing revisions and site logistics','','PROJECT DEPENDENT / ENGINEER REVIEW'],
      ['02','Survey control','Verify survey datum / coordinate system / control network before any set-out','01','NOT CONFIGURED'],
      ['03','Site preparation','Confirm access, services locating, temporary protection and site safety arrangements','02','NOT CONFIGURED'],
      ['04','Earthworks','Set out and execute excavation to approved dimensions and support / dewatering method','03','NOT CONFIGURED'],
      ['05','Founding acceptance','Inspect founding strata, groundwater condition and accepted founding level before foundation placement','04','HOLD POINT · GEOTECHNICAL APPROVAL'],
      ['06','Foundation installation','Install formwork / reinforcement / embeds and complete pre-pour inspection','05','HOLD POINT · STRUCTURAL APPROVAL'],
      ['07','Concrete placement','Place concrete under approved method; record batch, tests, curing and pour traceability','06','NOT CONFIGURED'],
      ['08','Superstructure cycle','Repeat approved member / slab / wall sequence with inspections at defined hold points','07','NOT CONFIGURED'],
      ['09','MEP first fix','Install coordinated services, supports, sleeves and penetrations before concealment','08','NOT CONFIGURED'],
      ['10','Enclosure / waterproofing','Complete approved envelope, wet-area and roof weatherproofing inspections','08','NOT CONFIGURED'],
      ['11','Finishes and equipment','Complete approved finishes, equipment installation and quality inspections','09;10','NOT CONFIGURED'],
      ['12','Testing / commissioning','Test each applicable building system using approved commissioning procedures','11','NOT CONFIGURED'],
      ['13','Handover','Close defects and deliver as-built drawings, asset registers, O&M, warranty and training records','12','NOT CONFIGURED']
    ];
    artifacts.push(csvArtifact('06-FIELD-EXECUTION/CONSTRUCTION-SEQUENCE-AND-DEPENDENCY-TEMPLATE-v159.csv', [['Sequence','Stage','Typical activity / decision','Predecessor','Status'], ...sequence], 'TERRAVEX v159 generic sequence template; not a project-approved method statement or CPM schedule'));
    const daily = [['Date','Project / area','Activity','Drawing number','Revision / status','Grid / level / chainage','Permit / risk assessment reference','Inspection / test reference','Measured result','NCR / corrective action','Engineer / inspector','Signature / time'], ['', '', '', '', 'VERIFY LATEST APPROVED ISSUE', '', '', '', '', '', '', '']];
    artifacts.push(csvArtifact('06-FIELD-EXECUTION/DAILY-FIELD-ENGINEER-RECORD-TEMPLATE-v159.csv', daily, 'TERRAVEX v159 daily field record blank template'));

    // Detailed register/gap index combines generated deliverables and honest blockers.
    const fieldCategories = [
      ['Architecture', /room|door|window|stair|wall|floor|roof|facade|opening|architect/i],
      ['Structural', /structural|beam|column|slab|rebar|reinforce|concrete|steel|load|member|shear|moment/i],
      ['Geotechnical / foundation', /soil|borehole|spt|cpt|groundwater|geotech|foundation|pile|footing|raft|settlement/i],
      ['MEP / fire', /mep|plumb|water|drain|pipe|hvac|duct|electrical|cable|fire|sprinkler|hydrant|alarm/i],
      ['Quantity / procurement', /boq|quantity|takeoff|material|procurement|rate|cost|supplier|wastage/i],
      ['Construction / H&S / QAQC', /construction|sequence|method|safety|permit|inspection|test|quality|curing|compaction|formwork|temporary/i]
    ];
    const inputSummary = fieldCategories.map(([name,rx])=>({discipline:name,enteredFields:(snapshot.fields||[]).filter(f=>f&&f.provided&&rx.test([f.pageTitle,f.page,f.group,f.label,f.id].join(' '))).length}));
    const gapMatrix = {
      schema:'terravex.field-execution-detail-completeness.v159',version:VERSION,
      project:{name:snapshot.projectName||null,id:snapshot.projectId||null,fingerprint:snapshot.inputFingerprint||null},
      generatedAt:new Date().toISOString(),status,sourceInputSummary:inputSummary,
      generatedDrawings:drawings,missingOrBlocked:gaps,
      notes:[
        'CAD geometry is emitted only from a current source module output or current canonical Section 01 geometry.',
        'The site/building set-out file uses LOCAL XY coordinates and source basis; it is not a legal survey control network or reduced-level setting-out drawing.',
        'V111 floor layouts and room partitions are area-based schematic coordination geometry. They are not approved architectural wall/door/window set-out.',
        'The reinforcement CAD, when included, is only one current linked member package; its 3D output is a centreline wireframe, not a solid bent-bar model or complete building BBS.',
        'The V92 structural reference, when included, is a user-entered 2D frame analysis model. It is not a full 3D building FEM or complete design code checker.',
        'MEP, fire, geotechnical, foundation, temporary works and construction-method data remain input/evidence registers unless a dedicated current module returns actual geometry/design outputs.',
        'Generic ITP and sequence templates must be tailored to the contract, adopted code, approved shop drawings, method statements and qualified engineer instructions.',
        'No drawing in this package is automatically IFC or approved for construction. A responsible professional must review, coordinate, sign and issue controlled revisions.'
      ]
    };
    artifacts.push({name:'02-FIELD-SHEETS/FIELD-DETAIL-COMPLETENESS-AND-BLOCKERS-v159.json',content:json(gapMatrix),type:'application/json',source:'v159 source module integrations + current input snapshot',validation:'GENERATED_OUTPUTS_AND_UNAVAILABLE_DESIGN_GEOMETRY_DISCLOSED'});
    artifacts.push(csvArtifact('02-FIELD-SHEETS/FIELD-DRAWING-REGISTER-v159.csv', [['Drawing no.','Title','File','Status','Source','Units'], ...drawings.map(d=>[d.drawingNo,d.title,d.file,d.status,d.source,d.unit])], 'v159 generated current source-module drawings'));
    artifacts.push({name:'04-REPORTS/FIELD-EXECUTION-DETAIL-COMPLETENESS-REPORT-v159.html',content:'<!doctype html><html><head><meta charset="utf-8"><title>TERRAVEX Field Execution Detail Completeness v159</title><style>body{font:14px/1.5 Arial,sans-serif;max-width:1150px;margin:28px auto;padding:0 18px;color:#203445}h1,h2{color:#18536b}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:12px}td,th{border:1px solid #cbd6de;padding:7px;vertical-align:top;text-align:left}th{background:#edf3f6}.hold{color:#9b3c2b;font-weight:bold}.note{padding:12px;background:#fff4df;border-left:4px solid #c18a35}</style></head><body><h1>TERRAVEX · FIELD EXECUTION DETAIL COMPLETENESS</h1><p><b>Project:</b> '+ascii(snapshot.projectName||'Unnamed project')+' · <b>Input fingerprint:</b> '+ascii(snapshot.inputFingerprint||'Not recorded')+' · <b>Generated:</b> '+new Date().toISOString()+'</p><div class="note"><b>Issue boundary:</b> This report identifies which real source-module CAD outputs were generated and which discipline-specific geometry is unavailable. It is not an IFC issue or construction approval.</div><h2>Current output status</h2><table><tr><th>Output area</th><th>Status</th></tr>'+Object.entries(status).map(([k,v])=>'<tr><td>'+ascii(k)+'</td><td>'+ascii(v)+'</td></tr>').join('')+'</table><h2>Generated drawings</h2><table><tr><th>Drawing</th><th>Title</th><th>File</th><th>Status</th></tr>'+drawings.map(d=>'<tr><td>'+ascii(d.drawingNo)+'</td><td>'+ascii(d.title)+'</td><td>'+ascii(d.file)+'</td><td>'+ascii(d.status)+'</td></tr>').join('')+'</table><h2>Missing / blocked detail</h2><table><tr><th>Discipline / output</th><th>Status</th><th>Reason</th></tr>'+gaps.map(g=>'<tr><td>'+ascii(g.area)+'</td><td class="hold">'+ascii(g.status)+'</td><td>'+ascii(g.reason)+'</td></tr>').join('')+'</table><h2>Important use limits</h2><ul>'+gapMatrix.notes.map(x=>'<li>'+ascii(x)+'</li>').join('')+'</ul></body></html>',type:'text/html;charset=utf-8',source:'v159 field execution output audit',validation:'HTML_REPORT_WITH_GENERATED_AND_BLOCKED_OUTPUTS'});
    const index = {schema:'terravex.field-execution-detail-pack.v159',version:VERSION,projectName:snapshot.projectName||null,projectId:snapshot.projectId||null,inputFingerprint:snapshot.inputFingerprint||null,status,artifacts:artifacts.map(a=>({name:a.name,type:a.type,source:a.source,validation:a.validation,bytes:new TextEncoder().encode(a.content).byteLength})),drawings,gaps};
    artifacts.push({name:'00-START-HERE/FIELD-EXECUTION-DETAIL-INDEX-v159.json',content:json(index),type:'application/json',source:'v159 generated field execution package index',validation:'FILE_INDEX_WITH_SOURCE_STATUS_AND_BYTE_COUNTS'});
    return {artifacts,status,drawings,gaps,stats:{version:VERSION,artifactCount:artifacts.length,drawingCount:drawings.length,gapCount:gaps.length,dxfCount:artifacts.filter(a=>a.name.toLowerCase().endsWith('.dxf')).length}};
  }
  const api = {version:VERSION,build,validateDxf,withExpectedDxfUnits,buildSettingOutReference:buildSettingOut,validPolygon,footprintWithinSite};
  root.TERRAVEX_FIELD_EXECUTION_DETAIL_ENGINE_V159 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
