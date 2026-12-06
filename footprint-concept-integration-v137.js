/* TERRAVEX APEX v137 — final footprint / building-concept state coordinator.
 * Loaded after v131/v132/v134/v136. Visible Section 01 geometry is authoritative.
 * The selected Building Concept remains an independent design layer and is re-applied
 * after the previous asynchronous render queues settle. Fail closed on geometry mismatch.
 */
(function(root){
 'use strict';
 if(root.TERRAVEX_FOOTPRINT_CONCEPT_INTEGRATION_V137)return;
 var VERSION='v137.1.0',timer=0,seq=0,last={version:VERSION,state:'WAITING',selectedShape:null,renderedShape:null,designId:null,designProfile:null,message:'Waiting for Section 01 geometry and Building Concept selections.'};
 var $=function(id){return document.getElementById(id);};
 function selected(){var e=$('engGeometry'),h=$('engShape');return String(e&&e.value||h&&h.value||'rectangle').trim();}
 function activeRecord(){return root.TERRAVEX_DESIGN_PREVIEW||root.TERRAVEX_ACTIVE_CATALOG_DESIGN||{id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'base-massing',category:'Base project massing'};}
 function expectedFootprint(result){
  if(!result||!Array.isArray(result.sitePoints)||result.sitePoints.length<3)return [];
  var p=result.sitePoints,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  p.forEach(function(v){minX=Math.min(minX,Number(v[0]));maxX=Math.max(maxX,Number(v[0]));minY=Math.min(minY,Number(v[1]));maxY=Math.max(maxY,Number(v[1]));});
  var cx=(minX+maxX)/2,cy=(minY+maxY)/2,scale=Math.sqrt(Math.max(.0001,Math.min(1,Number(result.coverage)/100)));
  return p.map(function(v){return [(Number(v[0])-cx)*scale,(Number(v[1])-cy)*scale];});
 }
 function samePoints(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every(function(p,i){return p&&b[i]&&Math.hypot(Number(p[0])-Number(b[i][0]),Number(p[1])-Number(b[i][1]))<=1e-4;});}
 function selectedBuilding(rec){var items=rec&&Array.isArray(rec.components)&&rec.components.length?rec.components:(rec?[rec]:[]);return items.find(function(x){return String(x&&x.group||'').toLowerCase()==='building';})||null;}
 function setMessage(message,state){var n=$('engThreeModelStatus');if(n)n.textContent=message;var stage=$('engThreeModelStage');if(stage){stage.dataset.tvxConceptSyncVersion=VERSION;stage.dataset.tvxConceptSyncState=state||'UNKNOWN';stage.dataset.tvxSelectedFootprint=selected();}}
 function fail(message,shape,result,record){
  var stage=$('engThreeModelStage'),canvas=$('engMassCanvas'),view=null,status=null;
  try{var mon=root.TERRAVEX_LIVE_3D_MONITOR;view=mon&&mon.getViewGeometry?mon.getViewGeometry():null;status=mon&&mon.getStatus?mon.getStatus():null;}catch(_){}
  if(stage){stage.dataset.tvxConceptSyncState='HOLD';stage.dataset.tvxSelectedFootprint=shape;stage.dataset.tvxRenderedFootprint=String(status&&status.footprintShape||'');}
  if(canvas)canvas.hidden=false;
  var msg='FOOTPRINT / BUILDING CONCEPT SYNC HOLD · '+shape.toUpperCase()+' · '+String(message||'Current selection could not be verified.');
  setMessage(msg,'HOLD');
  last={version:VERSION,state:'HOLD',selectedShape:shape,renderedShape:status&&status.footprintShape||null,designId:record&&record.id||null,designProfile:view&&view.appliedBuildingProfile||null,calculatedShape:result&&result.shape||null,message:msg};
  try{root.dispatchEvent(new CustomEvent('tvx:footprint-concept-sync',{detail:Object.assign({},last)}));}catch(_){}
  return false;
 }
 function reconcile(reason){
  var shape=selected(),visible=$('engGeometry'),hidden=$('engShape'),studio=root.TERRAVEX_ENGINEERING_STUDIO,mon=root.TERRAVEX_LIVE_3D_MONITOR,stage=$('engThreeModelStage');
  if(hidden&&visible)hidden.value=visible.value;
  if(shape==='none'){last={version:VERSION,state:'NO_FOOTPRINT',selectedShape:shape,renderedShape:null,designId:activeRecord().id||null,designProfile:null,message:'No plot geometry selected. Existing base design is retained; no footprint geometry was applied.'};setMessage(last.message,'NO_FOOTPRINT');return true;}
  if(!studio||typeof studio.calculate!=='function'||!mon||typeof mon.render!=='function'||!stage)return fail('Engineering Studio, native monitor or viewport is unavailable.',shape,null,activeRecord());
  var draft=root.TERRAVEX_FOOTPRINT_DESIGN_STUDIO_V134,applied=false,result=null;
  try{
   if(draft&&typeof draft.refresh==='function')applied=draft.refresh()===true;
   if(!applied){result=studio.calculate();if(!result)throw new Error('Engineering calculation returned no current model.');}
   result=studio.getLatest?studio.getLatest():result;
   if(!result)throw new Error('Latest Section 01 model is unavailable.');
   if(String(result.shape||result.modelGeometry||'')!==shape)throw new Error('Visible selector and calculated model shape IDs differ.');
   var record=activeRecord();
   if(mon.render(result,record)!==true)throw new Error('Live 3D renderer rejected the current geometry/design selection.');
   try{studio.drawFloorPlan&&studio.drawFloorPlan(result);}catch(_){/* preserve the valid 3D model; plan status is verified below where available */}
   var view=mon.getViewGeometry?mon.getViewGeometry():null,status=mon.getStatus?mon.getStatus():{},expected=expectedFootprint(result),geometryOk=!!(view&&view.footprintShape===shape&&samePoints(view.footprint,expected));
   if(!status.rendered||String(status.footprintShape||'')!==shape||!geometryOk)throw new Error('Final 2D/3D footprint geometry identity check failed.');
   var building=selectedBuilding(record),profileOk=!building||!!(view&&view.buildingConceptApplied&&view.appliedBuildingProfile&&view.appliedBuildingProfile!=='generic-building');
   if(building&&!profileOk)throw new Error('Selected Building Concept was not reported as applied to the current footprint.');
   if(stage){stage.hidden=false;stage.removeAttribute('hidden');stage.removeAttribute('aria-hidden');stage.style.display='block';stage.style.visibility='visible';stage.dataset.tvxSelectedFootprint=shape;stage.dataset.tvxRenderedFootprint=shape;stage.dataset.tvxConceptSyncState='SYNCED';stage.dataset.tvxDesignId=String(record.id||'');}
   if($('engMassCanvas'))$('engMassCanvas').hidden=true;
   var msg='FOOTPRINT + BUILDING CONCEPT SYNCED · '+shape.toUpperCase()+' · '+view.footprintVertexCount+' VERTICES · '+(building?String(building.name||'BUILDING CONCEPT'):'BASE MASSING')+' · '+String(view.conformingProfileStatus||'PROFILE CHECKED');
   setMessage(msg,'SYNCED');
   last={version:VERSION,state:'SYNCED',reason:String(reason||'selection-change'),selectedShape:shape,renderedShape:view.footprintShape,designId:record.id||null,designName:record.name||null,designProfile:view.appliedBuildingProfile||view.buildingProfile||null,conceptApplied:!!(view&&view.buildingConceptApplied),conformingProfileStatus:view&&view.conformingProfileStatus||null,footprintVertexCount:view.footprintVertexCount,geometrySignature:view.geometrySignature||null,message:msg};
   try{root.dispatchEvent(new CustomEvent('tvx:footprint-concept-sync',{detail:Object.assign({},last)}));}catch(_){}
   return true;
  }catch(error){return fail(error&&error.message||error,shape,result,activeRecord());}
 }
 function schedule(reason,delay){seq++;var ticket=seq;if(timer)clearTimeout(timer);var shape=selected();last.state='QUEUED';last.selectedShape=shape;last.message='Synchronizing latest footprint and Building Concept · '+shape;setMessage('SYNCHRONIZING LATEST FOOTPRINT + BUILDING CONCEPT · '+shape.toUpperCase()+'…','QUEUED');timer=setTimeout(function(){timer=0;if(ticket!==seq)return;reconcile(reason);},Number(delay)||2550);}
 function onProjectInput(event){var t=event&&event.target;if(!t)return;if(t.id==='engGeometry'){var h=$('engShape');if(h)h.value=t.value;}if(['engGeometry','engShape','engFloors','engUse','engLayoutStyle','engCoverage','engDimA','engDimB','engFloorHeight','tvxManualDimensionsEnabled','tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage'].indexOf(t.id)>=0)schedule('project-selection:'+t.id,2650);}
 function onCatalog(event){var d=event&&event.detail||{};if(d.components&&d.components.length||d.id)schedule('building-concept-selection',420);}
 function init(){
  if(!$('page-engineering')||!$('engGeometry')||!$('engThreeModelStage'))return;
  document.addEventListener('input',onProjectInput,true);document.addEventListener('change',onProjectInput,true);
  root.addEventListener('terravex:design-catalog-selected',onCatalog);
  root.addEventListener('tvx:footprint-v134-applied',function(){schedule('v134-footprint-applied',300);});
  var page=$('page-engineering');if(typeof MutationObserver!=='undefined'&&page){var observer=new MutationObserver(function(){if(page.classList&&page.classList.contains('active'))schedule('engineering-panel-opened',800);});observer.observe(page,{attributes:true,attributeFilter:['class']});}
  schedule('initial-v137-sync',2800);
 }
 var api={version:VERSION,refresh:function(reason){if(timer)clearTimeout(timer);timer=0;seq++;return reconcile(reason||'manual-refresh');},schedule:function(reason){schedule(reason||'api-schedule',2650);},getStatus:function(){return Object.assign({},last);}};
 root.TERRAVEX_FOOTPRINT_CONCEPT_INTEGRATION_V137=api;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(window);
