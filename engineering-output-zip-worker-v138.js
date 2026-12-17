/* TERRAVEX APEX v165.0.0 field-delivery ZIP worker. Backward-compatible BUILD_TVX_ZIP message. */
'use strict';
const enc = new TextEncoder();
const MAX_FILE_BYTES = 24 * 1024 * 1024;
const MAX_TOTAL_BYTES = 80 * 1024 * 1024;
const MAX_ENTRIES = 65535;
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ bytes[i]) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}
function safePath(value) {
  const path = String(value || '').replace(/\\/g, '/');
  const parts = path.split('/');
  if (!path || path.startsWith('/') || /^[A-Za-z]:/.test(path) || path.includes('\u0000') ||
      parts.some(part => !part || part === '.' || part === '..')) {
    throw new Error('Unsafe ZIP entry path: ' + path);
  }
  return parts.map(part => part.replace(/[\u0000-\u001f]/g, '-')).join('/');
}
function stamp() {
  const date = new Date();
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}
function build(files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('No files supplied for ZIP packaging.');
  if (files.length > MAX_ENTRIES) throw new Error('ZIP32 entry count exceeds 65,535.');
  const names = new Set();
  const prepared = [];
  let totalBytes = 0;
  for (const file of files) {
    const name = safePath(file && file.name);
    if (names.has(name)) throw new Error('Duplicate ZIP entry path: ' + name);
    names.add(name);
    const nameBytes = enc.encode(name);
    const data = enc.encode(String(file && file.content != null ? file.content : ''));
    if (nameBytes.length > 65535) throw new Error('ZIP entry name is too long: ' + name);
    if (data.length > MAX_FILE_BYTES) throw new Error('ZIP entry exceeds 24 MB: ' + name);
    totalBytes += data.length;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('ZIP package exceeds the 80 MB uncompressed safety limit.');
    prepared.push({ name, nameBytes, data, crc: crc32(data), stamp: stamp() });
  }
  const parts = [];
  const central = [];
  let offset = 0;
  let bytesDone = 0;
  for (let i = 0; i < prepared.length; i++) {
    const entry = prepared[i];
    const local = new Uint8Array(30 + entry.nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint16(10, entry.stamp.time, true); lv.setUint16(12, entry.stamp.date, true);
    lv.setUint32(14, entry.crc, true); lv.setUint32(18, entry.data.length, true); lv.setUint32(22, entry.data.length, true);
    lv.setUint16(26, entry.nameBytes.length, true); lv.setUint16(28, 0, true); local.set(entry.nameBytes, 30);
    parts.push(local, entry.data);
    const centralRecord = new Uint8Array(46 + entry.nameBytes.length);
    const cv = new DataView(centralRecord.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, entry.stamp.time, true);
    cv.setUint16(14, entry.stamp.date, true); cv.setUint32(16, entry.crc, true);
    cv.setUint32(20, entry.data.length, true); cv.setUint32(24, entry.data.length, true);
    cv.setUint16(28, entry.nameBytes.length, true); cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true); cv.setUint16(34, 0, true); cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true); cv.setUint32(42, offset, true); centralRecord.set(entry.nameBytes, 46);
    central.push(centralRecord);
    offset += local.length + entry.data.length;
    if (offset > 0xffffffff) throw new Error('ZIP32 local data offset exceeded.');
    bytesDone += entry.data.length;
    self.postMessage({ type: 'progress', done: i + 1, total: prepared.length, bytesDone, bytesTotal: totalBytes });
  }
  const centralSize = central.reduce((sum, record) => sum + record.length, 0);
  if (centralSize > 0xffffffff || offset + centralSize + 22 > 0xffffffff) throw new Error('ZIP32 central directory or archive size exceeded.');
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
  ev.setUint16(8, prepared.length, true); ev.setUint16(10, prepared.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
  const blob = new Blob(parts.concat(central, [end]), { type: 'application/zip' });
  return { blob, meta: { fileCount: prepared.length, uncompressedBytes: totalBytes, archiveBytes: blob.size, centralDirectoryBytes: centralSize, format: 'ZIP32-STORE', release: '165.0.0' } };
}
self.onmessage = event => {
  const data = event.data || {};
  if (data.type !== 'BUILD_TVX_ZIP') return;
  try {
    const result = build(data.files || []);
    self.postMessage({ type: 'done', blob: result.blob, meta: result.meta });
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error && error.message || error) });
  }
};
