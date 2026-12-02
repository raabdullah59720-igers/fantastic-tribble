(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TERRAVEX_MULTI_HAZARD_CORE_V102 = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const BANGLADESH = { minLat: 20.5, maxLat: 26.8, minLon: 88.0, maxLon: 92.8 };
  const finite = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function normalizeUSGSEvent(feature) {
    if (!feature || !feature.properties || !feature.geometry || !Array.isArray(feature.geometry.coordinates)) return null;
    const c = feature.geometry.coordinates;
    const p = feature.properties;
    if (!finite(c[0]) || !finite(c[1]) || !finite(p.time)) return null;
    const lon = Number(c[0]), lat = Number(c[1]);
    const depth = finite(c[2]) ? Number(c[2]) : null;
    const time = Number(p.time);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(time) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return {
      id: String(feature.id || p.code || `${time}:${lat}:${lon}`),
      magnitude: finite(p.mag) ? Number(p.mag) : null,
      place: String(p.place || 'Location not supplied'),
      time,
      updated: finite(p.updated) ? Number(p.updated) : null,
      latitude: lat,
      longitude: lon,
      depthKm: depth,
      alert: p.alert == null ? null : String(p.alert).toLowerCase(),
      tsunamiFlag: Number(p.tsunami) === 1,
      significance: finite(p.sig) ? Number(p.sig) : 0,
      felt: finite(p.felt) ? Number(p.felt) : null,
      stationCount: finite(p.nst) ? Number(p.nst) : null,
      azimuthalGap: finite(p.gap) ? Number(p.gap) : null,
      rms: finite(p.rms) ? Number(p.rms) : null,
      magnitudeError: finite(p.magError) ? Number(p.magError) : null,
      horizontalErrorKm: finite(p.horizontalError) ? Number(p.horizontalError) : null,
      timeErrorSeconds: finite(p.timeError) ? Number(p.timeError) : null,
      status: String(p.status || 'unknown'),
      url: typeof p.url === 'string' ? p.url : '',
      source: 'USGS ComCat / GeoJSON'
    };
  }

  function normalizeEMSCEvent(feature) {
    if (!feature || !feature.geometry || !Array.isArray(feature.geometry.coordinates)) return null;
    const p = feature.properties || {}, c = feature.geometry.coordinates;
    const first = (obj, keys) => { for (const key of keys) if (obj && finite(obj[key])) return Number(obj[key]); return null; };
    const timeRaw = p.Time || p.time || p.originTime;
    const time = typeof timeRaw === 'number' ? timeRaw : Date.parse(timeRaw || '');
    if (!Number.isFinite(time) || !finite(c[0]) || !finite(c[1])) return null;
    return {
      id: String(p.source_id || p.eventid || feature.id || `${time}:${c[1]}:${c[0]}`),
      magnitude: first(p, ['Mag','mag','magnitude']),
      place: String(p.Flynn_region || p.region || 'Region not supplied by EMSC'),
      time,
      updated: Date.parse(p.Lastupdate || p.updated || '') || null,
      latitude: Number(c[1]), longitude: Number(c[0]),
      depthKm: finite(c[2]) ? Number(c[2]) : first(p, ['Depth','depth']),
      alert: null, tsunamiFlag: false,
      stationCount: first(p, ['Nsta','nsta','stationCount']),
      azimuthalGap: first(p, ['Gap','gap','azimuthalGap']),
      rms: first(p, ['Rms','rms']),
      magnitudeError: first(p, ['MagError','magError']),
      horizontalErrorKm: first(p, ['horizontalErrorKm','horizontalError']),
      timeErrorSeconds: first(p, ['Stime','stime','timeError']),
      status: 'catalogue', url: p.url || '', source: 'EMSC SeismicPortal'
    };
  }
  function haversineKm(a, b) {
    const rad = d => d * Math.PI / 180;
    const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  }
  function clusterCatalogEvents(usgsEvents, emscEvents, limits) {
    const cfg = Object.assign({ timeSeconds: 90, distanceKm: 75, magnitudeDelta: 1.0 }, limits || {});
    const emsc = (emscEvents || []).slice();
    return (usgsEvents || []).map(event => {
      const candidates = emsc.map(other => ({ other, dt: Math.abs(event.time - other.time) / 1000, distanceKm: haversineKm(event, other), dm: event.magnitude == null || other.magnitude == null ? null : Math.abs(event.magnitude - other.magnitude) }))
        .filter(x => x.dt <= cfg.timeSeconds && x.distanceKm <= cfg.distanceKm)
        .sort((a, b) => (a.dt / cfg.timeSeconds) + (a.distanceKm / cfg.distanceKm) - ((b.dt / cfg.timeSeconds) + (b.distanceKm / cfg.distanceKm)));
      const best = candidates[0] || null;
      const magnitudeDisagreement = best && best.dm != null && best.dm > cfg.magnitudeDelta;
      return Object.assign({}, event, {
        corroboration: best ? { sources: ['USGS', 'EMSC'], timeDeltaSeconds: Number(best.dt.toFixed(1)), centroidSeparationKm: Number(best.distanceKm.toFixed(1)), magnitudeDelta: best.dm == null ? null : Number(best.dm.toFixed(2)) } : { sources: ['USGS'], timeDeltaSeconds: null, centroidSeparationKm: null, magnitudeDelta: null },
        corroborationLevel: best ? (magnitudeDisagreement ? 'REVIEW_DISAGREEMENT' : 'TWO_CATALOGUES_MATCH') : 'USGS_ONLY',
        requiresReview: !!magnitudeDisagreement,
        matchingCatalogueEventId: best ? best.other.id : null,
        matchingCatalogueMetadata: best ? {
          stationCount: best.other.stationCount,
          azimuthalGap: best.other.azimuthalGap,
          rms: best.other.rms,
          magnitude: best.other.magnitude,
          source: best.other.source
        } : null
      });
    });
  }
  function parseMiniSeed2Header(payload) {
    let bytes;
    if (payload instanceof Uint8Array) bytes = payload;
    else if (payload instanceof ArrayBuffer) bytes = new Uint8Array(payload);
    else if (ArrayBuffer.isView(payload)) bytes = new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
    else return null;
    if (bytes.length < 48) return null;
    const text = (a, b) => String.fromCharCode(...bytes.slice(a, b)).trim();
    const be = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const year = be.getUint16(20, false), dayOfYear = be.getUint16(22, false);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const maxDay = leap ? 366 : 365;
    if (year < 1900 || year > 2200 || dayOfYear < 1 || dayOfYear > maxDay) return null;
    const hour = bytes[24], minute = bytes[25], second = bytes[26], tenthMilli = be.getUint16(28, false);
    if (hour > 23 || minute > 59 || second > 60 || tenthMilli > 9999) return null;
    const sampleCount = be.getUint16(30, false), factor = be.getInt16(32, false), multiplier = be.getInt16(34, false);
    const dataOffset = be.getUint16(44, false), firstBlockette = be.getUint16(46, false);
    let sampleRate = null;
    if (factor > 0) sampleRate = multiplier > 0 ? factor * multiplier : multiplier < 0 ? factor / Math.abs(multiplier) : factor;
    else if (factor < 0) sampleRate = multiplier > 0 ? multiplier / Math.abs(factor) : multiplier < 0 ? 1 / (Math.abs(factor) * Math.abs(multiplier)) : 1 / Math.abs(factor);
    let encoding = null, wordOrder = null, recordLength = null, blockette1000Found = false;
    let offset = firstBlockette, visited = new Set();
    for (let n = 0; offset > 0 && offset + 8 <= bytes.length && n < 32 && !visited.has(offset); n++) {
      visited.add(offset);
      const type = be.getUint16(offset, false), next = be.getUint16(offset + 2, false);
      if (type === 1000 && offset + 8 <= bytes.length) {
        encoding = bytes[offset + 4]; wordOrder = bytes[offset + 5];
        const exponent = bytes[offset + 6];
        if (exponent >= 8 && exponent <= 20) recordLength = 2 ** exponent;
        blockette1000Found = true; break;
      }
      offset = next;
    }
    const activityFlags = bytes[36], ioFlags = bytes[37], dataQualityFlags = bytes[38];
    const rawTimestamp = Date.UTC(year, 0, dayOfYear, hour, minute, second) + tenthMilli * 0.1;
    const timeCorrection = be.getInt32(40, false); // 0.0001 seconds per count
    const timeCorrectionApplied = (activityFlags & 0x02) !== 0;
    const timestamp = rawTimestamp + (timeCorrectionApplied ? 0 : timeCorrection * 0.1);
    const dataQualityIssues = [];
    const qualityFlagNames = [
      [0x01, 'AMPLIFIER_SATURATION'], [0x02, 'DIGITIZER_CLIPPING'], [0x04, 'SPIKES_DETECTED'],
      [0x08, 'GLITCHES_DETECTED'], [0x10, 'MISSING_OR_PADDED_DATA'], [0x20, 'TELEMETRY_SYNC_ERROR'],
      [0x40, 'DIGITAL_FILTER_CHARGING'], [0x80, 'TIME_TAG_QUESTIONABLE']
    ];
    for (const [mask, name] of qualityFlagNames) if (dataQualityFlags & mask) dataQualityIssues.push(name);
    const qualityIndicator = text(6, 7);
    return {
      sequenceNumber: text(0, 6), qualityIndicator, qualityMeaning: ({ D: 'INDETERMINATE', R: 'RAW', Q: 'QUALITY_CONTROLLED', M: 'MERGED_OR_MODIFIED' })[qualityIndicator] || 'UNKNOWN',
      station: text(8, 13), location: text(13, 15), channel: text(15, 18), network: text(18, 20),
      year, dayOfYear, rawTimestamp, timestamp, timeCorrection, timeCorrectionApplied,
      activityFlags, ioFlags, clockLocked: (ioFlags & 0x20) !== 0, dataQualityFlags, dataQualityIssues,
      sampleCount, sampleRate: Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : null,
      dataOffset, firstBlockette, encoding, wordOrder, recordLength, blockette1000Found,
      payloadLength: bytes.length, recordLengthMatches: recordLength == null ? null : recordLength === bytes.length
    };
  }
  function assessMiniSeed2Record(header, packetStation) {
    if (!header) return { grade: 'UNREADABLE', issues: ['HEADER_INVALID'] };
    const issues = [];
    if (!['D', 'R', 'Q', 'M'].includes(header.qualityIndicator)) issues.push('UNKNOWN_QUALITY_INDICATOR');
    if (!header.blockette1000Found) issues.push('BLOCKETTE_1000_NOT_FOUND');
    if (header.recordLengthMatches === false) issues.push('RECORD_LENGTH_MISMATCH');
    if (!header.sampleCount || header.sampleCount > 100000) issues.push('SAMPLE_COUNT_REVIEW');
    if (!header.sampleRate || header.sampleRate > 2000) issues.push('SAMPLE_RATE_REVIEW');
    if (header.dataOffset < 48 || header.dataOffset >= header.payloadLength) issues.push('DATA_OFFSET_INVALID');
    if (Array.isArray(header.dataQualityIssues)) issues.push(...header.dataQualityIssues);
    const expected = `${header.network}_${header.station}`;
    if (packetStation && expected !== packetStation) issues.push('STATION_ID_MISMATCH');
    const ageMs = Date.now() - header.timestamp;
    if (ageMs < -300000 || ageMs > 24 * 3600000) issues.push('RECORD_TIME_OUTSIDE_24H_WINDOW');
    return { grade: issues.length ? 'REVIEW' : 'HEADER_VALID', issues, timestampAgeMs: ageMs, channel: `${header.location}_${header.channel}`, qualityIndicator: header.qualityIndicator, qualityMeaning: header.qualityMeaning, timeCorrectionApplied: !!header.timeCorrectionApplied, clockLocked: !!header.clockLocked };
  }
  function classifyFloodStage(level, dangerLevel) {
    if (!finite(level) || !finite(dangerLevel)) return { stage: 'INVALID_INPUT', deltaM: null, alertEligible: false, explanation: 'Enter a valid observed water level and official station danger level in the same datum and unit.' };
    const deltaM = Number(level) - Number(dangerLevel);
    if (deltaM < -0.5) return { stage: 'NORMAL_BELOW_DANGER', deltaM: Number(deltaM.toFixed(2)), alertEligible: false, explanation: 'More than 0.5 m below the station danger level.' };
    if (deltaM < 0) return { stage: 'NEAR_DANGER_WARNING', deltaM: Number(deltaM.toFixed(2)), alertEligible: false, explanation: 'Within 0.5 m below the station danger level.' };
    if (deltaM <= 1.0) return { stage: 'FLOOD_LEVEL', deltaM: Number(deltaM.toFixed(2)), alertEligible: true, explanation: 'At or above danger level and up to 1.0 m above it.' };
    return { stage: 'SEVERE_FLOOD_LEVEL', deltaM: Number(deltaM.toFixed(2)), alertEligible: true, explanation: 'More than 1.0 m above the station danger level.' };
  }

  function isInBounds(event, bounds) {
    const b = bounds || BANGLADESH;
    return !!event && event.latitude >= b.minLat && event.latitude <= b.maxLat && event.longitude >= b.minLon && event.longitude <= b.maxLon;
  }
  function isFresh(timestamp, now, maxAgeMs) {
    return finite(timestamp) && Number(now) - Number(timestamp) <= Number(maxAgeMs) && Number(timestamp) <= Number(now) + 60000;
  }
  function officialAlertLabel(level) {
    const v = String(level || '').toLowerCase();
    if (['red', 'orange', 'yellow', 'green'].includes(v)) return v.toUpperCase();
    return 'NOT ISSUED';
  }
  function eventNotificationKind(event) {
    // A catalog event is not an advance prediction or an official local warning.
    if (!event) return 'none';
    if (['red', 'orange', 'yellow'].includes(String(event.alert || '').toLowerCase())) return 'official-usgs-alert-level';
    if (event.magnitude !== null && event.magnitude >= 5.5) return 'significant-event-notification';
    return 'none';
  }
  function parseStationText(text) {
    const lines = String(text || '').split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const delimiter = lines[0].includes('|') ? '|' : lines[0].includes('\t') ? '\t' : ',';
    const headers = lines[0].split(delimiter).map(x => x.trim().toLowerCase());
    const pick = (row, names) => {
      const i = headers.findIndex(h => names.includes(h));
      return i >= 0 ? row[i] : '';
    };
    return lines.slice(1).map(line => {
      const row = line.split(delimiter).map(x => x.trim());
      const lat = Number(pick(row, ['latitude', 'lat']));
      const lon = Number(pick(row, ['longitude', 'lon']));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      return {
        network: pick(row, ['network', 'net']),
        station: pick(row, ['station', 'sta']),
        latitude: lat,
        longitude: lon,
        elevationM: Number(pick(row, ['elevation', 'elev'])) || null,
        site: pick(row, ['sitename', 'site name', 'name'])
      };
    }).filter(Boolean);
  }
  function classifyTsunamiHeadline(headline) {
    const s = String(headline || '').toLowerCase();
    if (/cancel|all clear|final information|no tsunami threat|no threat/.test(s)) return 'cancelled-or-all-clear';
    if (/warning/.test(s)) return 'warning';
    if (/watch/.test(s)) return 'watch';
    if (/advisory/.test(s)) return 'advisory';
    if (/information|bulletin|tsunami/.test(s)) return 'information';
    return 'other';
  }
  function ageLabel(timestamp, now) {
    if (!finite(timestamp)) return 'time unavailable';
    const ms = Math.max(0, Number(now || Date.now()) - Number(timestamp));
    const m = Math.floor(ms / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 48) return `${h} hr ago`;
    return `${Math.floor(h / 24)} d ago`;
  }

  function shouldNotifyEarthquakeEvent(kind, ageMs, firstCatalogueLoad) {
    if (!kind || kind === 'none' || !finite(ageMs)) return false;
    const maxAge = firstCatalogueLoad ? 5 * 60000 : 15 * 60000;
    return Number(ageMs) >= -60000 && Number(ageMs) <= maxAge;
  }
  function shouldNotifyTsunamiBulletin(classification, localRegionMatch, ageMs) {
    return ['warning', 'watch', 'advisory'].includes(String(classification)) && !!localRegionMatch && finite(ageMs) && Number(ageMs) >= -60000 && Number(ageMs) <= 60 * 60000;
  }

  function parseSeedLinkPacket(input) {
    let buffer;
    if (input instanceof ArrayBuffer) buffer = input;
    else if (ArrayBuffer.isView(input)) buffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
    else return null;
    if (buffer.byteLength < 17) return null;
    const view = new DataView(buffer), bytes = new Uint8Array(buffer);
    if (String.fromCharCode(bytes[0], bytes[1]) !== 'SE') return null;
    const format = String.fromCharCode(bytes[2]), subformat = String.fromCharCode(bytes[3]);
    const payloadLength = view.getUint32(4, true), sequence = view.getBigUint64 ? view.getBigUint64(8, true).toString() : null;
    const stationLength = bytes[16], payloadOffset = 17 + stationLength;
    if (payloadOffset > buffer.byteLength || payloadLength > buffer.byteLength - payloadOffset) return null;
    const station = new TextDecoder().decode(bytes.slice(17, payloadOffset));
    return { format, subformat, sequence, station, payloadLength, payload: bytes.slice(payloadOffset, payloadOffset + payloadLength) };
  }
  function makeSeedLinkStationCommands(stations, limit) {
    const max = Number.isInteger(limit) ? clamp(limit, 1, 24) : 12;
    const rad = d => d * Math.PI / 180;
    const distance = s => {
      const dLat = rad(s.latitude - 23.8), dLon = rad(s.longitude - 90.4);
      const a = Math.sin(dLat/2)**2 + Math.cos(rad(23.8))*Math.cos(rad(s.latitude))*Math.sin(dLon/2)**2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    };
    return (stations || []).map(s => {
      const network = String(s.network || '').trim(), station = String(s.station || '').trim();
      return { id: `${network}_${station}`, network, station, latitude: Number(s.latitude), longitude: Number(s.longitude) };
    }).filter(s => /^[A-Za-z0-9_-]{1,12}$/.test(s.network) && /^[A-Za-z0-9_-]{1,12}$/.test(s.station) && /^[A-Za-z0-9_-]{2,26}$/.test(s.id) && Number.isFinite(s.latitude) && Number.isFinite(s.longitude) && Math.abs(s.latitude) <= 90 && Math.abs(s.longitude) <= 180)
      .sort((a,b) => distance(a)-distance(b)).slice(0, max);
  }
  function makeSeedLinkHandshakeQueue(stations) {
    const queue = [];
    (stations || []).forEach(s => {
      queue.push({ command: `STATION ${s.id}`, kind: 'station', station: s.id });
      queue.push({ command: 'SELECT *_B_H_Z', kind: 'select', station: s.id });
      queue.push({ command: 'SELECT *_H_H_Z', kind: 'select', station: s.id });
      queue.push({ command: 'DATA', kind: 'data', station: s.id });
    });
    queue.push({ command: 'END', kind: 'end' });
    return queue;
  }
  function safeNumber(value, digits) {
    if (!finite(value)) return '—';
    return Number(value).toFixed(digits == null ? 1 : digits);
  }
  return Object.freeze({
    BANGLADESH,
    clamp,
    normalizeUSGSEvent,
    normalizeEMSCEvent,
    haversineKm,
    clusterCatalogEvents,
    parseMiniSeed2Header,
    assessMiniSeed2Record,
    classifyFloodStage,
    shouldNotifyEarthquakeEvent,
    shouldNotifyTsunamiBulletin,
    isInBounds,
    isFresh,
    officialAlertLabel,
    eventNotificationKind,
    parseStationText,
    classifyTsunamiHeadline,
    parseSeedLinkPacket,
    makeSeedLinkStationCommands,
    makeSeedLinkHandshakeQueue,
    ageLabel,
    safeNumber
  });
});
