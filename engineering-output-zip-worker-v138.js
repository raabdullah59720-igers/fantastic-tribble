/* TERRAVEX APEX v138.1 ZIP worker. Lookup-table CRC32, ZIP32 entry limit aligned with the package validator. */
'use strict';
const enc = new TextEncoder();
const CRC32_TABLE = (() => {
  const table=new Uint32Array(256);
  for(let n=0;n<256;n++) { let c=n; for(let k=0;k<8;k++) c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1); table[n]=c>>>0; }
  return table;
})();
function crc32(bytes) {
  let crc=0xffffffff;
  for(let i=0;i<bytes.length;i++) crc=(crc>>>8)^CRC32_TABLE[(crc^bytes[i])&0xff];
  return (crc^0xffffffff)>>>0;
}
function stamp() {
  const d=new Date();
  const time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
  const date=((Math.max(1980,d.getFullYear())-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  return {time,date};
}
function safePath(path) {
  const p=String(path||'file.txt').replace(/\\/g,'/');
  const parts=p.split('/');
  if(p.startsWith('/') || p.includes('\u0000') || parts.some(x=>!x || x==='.' || x==='..')) throw new Error('Unsafe ZIP path: '+p);
  return parts.map(x=>x.replace(/[\u0000-\u001f]/g,'-')).join('/');
}
function build(files) {
  if(!Array.isArray(files) || !files.length) throw new Error('No files supplied for ZIP packaging.');
  if(files.length>65535) throw new Error('ZIP file count exceeds the ZIP32 entry-count limit (65,535).');
  const parts=[],central=[]; let offset=0;
  for(let i=0;i<files.length;i++) {
    const f=files[i],name=enc.encode(safePath(f.name)),data=enc.encode(String(f.content==null?'':f.content)),crc=crc32(data),t=stamp();
    if(data.length>0xffffffff || offset>0xffffffff || name.length>65535) throw new Error('ZIP32 size threshold exceeded.');
    const local=new Uint8Array(30+name.length),v=new DataView(local.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint16(8,0,true);v.setUint16(10,t.time,true);v.setUint16(12,t.date,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);v.setUint16(28,0,true);local.set(name,30);parts.push(local,data);
    const c=new Uint8Array(46+name.length),cv=new DataView(c.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,t.time,true);cv.setUint16(14,t.date,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);c.set(name,46);central.push(c);offset+=local.length+data.length;
    self.postMessage({type:'progress',done:i+1,total:files.length});
  }
  const centralSize=central.reduce((n,a)=>n+a.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);
  return new Blob([...parts,...central,end],{type:'application/zip'});
}
self.onmessage = (event) => {
  const d=event.data||{};
  if(d.type!=='BUILD_TVX_ZIP') return;
  try { const blob=build(d.files||[]); self.postMessage({type:'done',blob}); }
  catch(error) { self.postMessage({type:'error',message:String(error&&error.message||error)}); }
};
