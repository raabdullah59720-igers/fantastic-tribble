/* TERRAVEX APEX v129 · Live 3D interior room geometry legend.
 * Reads the same fresh area-balanced room programme used by the native WebGL
 * renderer and the Autodesk-compatible DXF exporters. It does not invent
 * approved architectural coordinates, doors or windows.
 */
(function(){
  'use strict';
  var $=function(id){return document.getElementById(id);};
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function render(){
    var host=$('tvxV129RoomInfo');if(!host)return;
    var monitor=window.TERRAVEX_LIVE_3D_MONITOR;
    var data=null;try{data=monitor&&monitor.getRoomGeometry?monitor.getRoomGeometry():null;}catch(_){data=null;}
    if(!data||!data.available||!Array.isArray(data.floors)||!data.floors.length){
      host.hidden=false;host.innerHTML='<div class="tvx-v129-room-head"><b class="tvx-v129-room-title">INTERIOR ROOM GEOMETRY</b><span class="tvx-v129-room-state">WAITING / HOLD</span></div><div class="tvx-v129-room-summary">Run the current Mansion Studio floor-programme analysis and refresh the Section 01 model. Room geometry is not generated from stale or missing room schedules.</div><div class="tvx-v129-room-caveat">Room names and areas alone do not define architect-approved wall, door or window coordinates. The generated partitions will be labelled schematic.</div>';
      return;
    }
    var select=$('engVisualFloor'),idx=select?Number(select.value||0):0;
    if(!Number.isFinite(idx))idx=0;
    var floor=data.floors.find(function(f){return Number(f.floorIndex)===idx;})||data.floors[0];
    if(!floor){host.hidden=false;host.textContent='INTERIOR ROOM GEOMETRY · NO FLOOR PROGRAMME';return;}
    var rooms=Array.isArray(floor.rooms)?floor.rooms:[];
    var chips=rooms.slice(0,28).map(function(r){return '<span class="tvx-v129-room-chip">'+esc(r.name)+' <small>'+Number(r.areaM2||0).toFixed(2)+' m²</small></span>';}).join('');
    var more=rooms.length>28?'<span class="tvx-v129-room-chip">+'+(rooms.length-28)+' more rooms</span>':'';
    host.hidden=false;
    host.innerHTML='<div class="tvx-v129-room-head"><b class="tvx-v129-room-title">INTERIOR ROOM GEOMETRY · '+esc(floor.label||('LEVEL '+(idx+1)))+'</b><span class="tvx-v129-room-state">'+esc(floor.status||'SCHEMATIC PARTITIONS')+'</span></div>'+
      '<div class="tvx-v129-room-summary">'+rooms.length+' room zones · '+Number(floor.partitionCount||0)+' internal partition runs · '+Number(floor.wallHeightM||0).toFixed(2)+' m schematic partition height · '+Number(floor.wallThicknessM||0).toFixed(2)+' m display thickness · area closure error '+Number(floor.areaClosureErrorM2||0).toFixed(4)+' m².</div>'+
      '<div class="tvx-v129-room-list">'+chips+more+'</div>'+
      '<div class="tvx-v129-room-caveat">SCHEMATIC AREA-BALANCED ROOM PARTITIONS derived from the current per-floor room names/areas. They are not approved architectural wall set-out or structural elements. Door/window openings are omitted unless explicit coordinates are supplied. Verify the architect’s dimensioned plan before construction or setting out.</div>';
  }
  var queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;render();});}
  function init(){
    if(!$('tvxV129RoomInfo'))return;
    ['engVisualFloor','tvxMansionFloorSelect','tvxRoomModel','tvxMansionLevels','engFloors','engGeometry','engLayoutStyle'].forEach(function(id){$(id)&&$(id).addEventListener('change',function(){setTimeout(schedule,80);});});
    window.addEventListener('tvx:live3d-ready',schedule);
    window.addEventListener('tvx:live3d-mode-changed',schedule);
    window.addEventListener('terravex:design-catalog-selected',function(){setTimeout(schedule,180);});
    window.addEventListener('tvx:engineering-model-updated',schedule);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)schedule();});
    var status=$('engThreeModelStatus');if(status&&typeof MutationObserver!=='undefined')new MutationObserver(schedule).observe(status,{childList:true,subtree:true,characterData:true});
    setTimeout(function(){try{var m=window.TERRAVEX_LIVE_3D_MONITOR;if(m&&m.getRoomGeometry&&!m.getRoomGeometry().available)m.refresh&&m.refresh();}catch(_){}schedule();},650);setTimeout(schedule,1400);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  window.TERRAVEX_LIVE3D_INTERIOR_ROOM_GEOMETRY_V129={version:'v129.0.1',refresh:render,getStatus:function(){var d=window.TERRAVEX_LIVE_3D_MONITOR?.getRoomGeometry?.();return {loaded:true,available:!!d?.available,floors:d?.floors?.length||0};}};
})();
