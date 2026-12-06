/* TERRAVEX APEX v146 — validated live-3D footprint visual reconciliation.
 * Ensures the selected footprint polygon is the actual rendered envelope, not a bounding box.
 * Runs after existing input/calculation listeners and verifies the monitor's returned geometry.
 */
(function(root){
  'use strict';
  if(root.TERRAVEX_FOOTPRINT_VISUAL_REPAIR_V132)return;
  var VERSION='v146.0.0',timer=0,seq=0,last={version:VERSION,state:'WAITING',selectedShape:null,renderedShape:null,vertices:0,message:'Waiting for Engineering Studio.'};
  var $=function(id){return document.getElementById(id);};
  function selected(){var e=$('engGeometry');return String(e&&e.value||$('engShape')&&$('engShape').value||'rectangle').trim();}
  function setMessage(text,state){var s=$('engThreeModelStatus');if(s)s.textContent=text;var stage=$('engThreeModelStage');if(stage){stage.dataset.tvxVisualRepair=VERSION;stage.dataset.tvxVisualState=state||'UNKNOWN';stage.dataset.tvxSelectedShape=selected();}}
  function activeRecord(){return root.TERRAVEX_DESIGN_PREVIEW||root.TERRAVEX_ACTIVE_CATALOG_DESIGN||{id:'tvx-section01-base-massing',name:'SECTION 01 BASE MASSING',group:'building',category:'Base project massing'};}
  function expectedFootprint(result){
    if(!result||!Array.isArray(result.sitePoints)||result.sitePoints.length<3)return [];
    var monitor=root.TERRAVEX_LIVE_3D_MONITOR;
    if(!monitor||typeof monitor.buildFootprintGeometry!=='function')return [];
    try{var validated=monitor.buildFootprintGeometry(result.sitePoints,result.coverage);return validated&&validated.ok&&Array.isArray(validated.footprintPoints)?validated.footprintPoints.map(function(p){return p.slice();}):[];}
    catch(error){return [];}
  }
  function compareFootprint(actual,expected){
    if(!Array.isArray(actual)||actual.length!==expected.length)return false;
    for(var i=0;i<expected.length;i++)if(!actual[i]||Math.hypot(Number(actual[i][0])-expected[i][0],Number(actual[i][1])-expected[i][1])>1e-4)return false;
    return true;
  }
  function fail(message,result,shape){
    var stage=$('engThreeModelStage'),canvas=$('engMassCanvas');
    try{if(result&&root.TERRAVEX_ENGINEERING_STUDIO&&root.TERRAVEX_ENGINEERING_STUDIO.drawMassing){root.TERRAVEX_ENGINEERING_STUDIO.drawMassing(result,false);if(canvas){canvas.hidden=false;canvas.style.display='block';}}}catch(_){}
    if(stage){stage.dataset.tvxSelectedShape=shape;stage.dataset.tvxVisualState='MISMATCH';}
    setMessage('FOOTPRINT VISUAL REPAIR · HOLD · '+shape.toUpperCase()+' · '+String(message||'Preview not confirmed'),'MISMATCH');
    last={version:VERSION,state:'MISMATCH',selectedShape:shape,renderedShape:null,vertices:0,message:String(message||'Preview not confirmed')};return false;
  }
  function reconcile(reason){
    var shape=selected(),studio=root.TERRAVEX_ENGINEERING_STUDIO,monitor=root.TERRAVEX_LIVE_3D_MONITOR,stage=$('engThreeModelStage');
    if(!studio||typeof studio.calculate!=='function'||!monitor||typeof monitor.render!=='function'||!stage)return fail('Engineering Studio or native monitor dependency unavailable.',null,shape);
    var hidden=$('engShape');if(hidden)hidden.value=shape;
    var result;
    try{result=studio.calculate();}catch(e){return fail(e&&e.message||e,null,shape);}
    if(!result)return fail('Calculation returned no current geometry.',null,shape);
    if(String(result.shape||'')!==shape)return fail('Visible selector and calculated model are different.',result,shape);
    var ok=false;
    try{ok=monitor.render(result,activeRecord())===true;}catch(e){return fail(e&&e.message||e,result,shape);}
    if(!ok)return fail('Live renderer rejected the current model.',result,shape);
    try{monitor.reset&&monitor.reset();}catch(_){}
    try{root.dispatchEvent(new Event('tvx:live3d-force-resize'));}catch(_){}
    var status=monitor.getStatus?monitor.getStatus():{},view=monitor.getViewGeometry?monitor.getViewGeometry():null,expected=expectedFootprint(result);
    var visualMatch=!!(status.rendered&&String(status.footprintShape||'')===shape&&view&&view.footprintShape===shape&&compareFootprint(view.footprint,expected));
    var shapeLibrary=root.TERRAVEX_FOOTPRINT_GEOMETRY_V128;
    var extended=!!(shapeLibrary&&shapeLibrary.isExtended(shape));
    if(!visualMatch)return fail('Selected shape did not reach the monitor as matching 3D footprint coordinates.',result,shape);
    stage.hidden=false;stage.removeAttribute('hidden');stage.removeAttribute('aria-hidden');stage.style.display='block';stage.style.visibility='visible';stage.dataset.tvxSelectedShape=shape;stage.dataset.tvxRenderedShape=shape;stage.dataset.tvxVisualState='MATCHED';stage.dataset.tvxFootprintVertexCount=String(view.footprintVertexCount||0);
    var canvas=$('engMassCanvas');if(canvas)canvas.hidden=true;
    var msg='LIVE 3D SHAPE MATCHED · '+shape.toUpperCase()+' · '+(view.footprintVertexCount||0)+' VERTICES · '+(view.footprintTessellationStatus||'TESS. NOT REPORTED')+' · '+(view.footprintGeometryValidation||'GEOMETRY NOT REPORTED')+' · '+(extended?'FOOTPRINT-FAITHFUL MASSING':'CONTAINMENT-GUARDED MASSING');
    setMessage(msg,'MATCHED');
    last={version:VERSION,state:'MATCHED',reason:String(reason||'reconcile'),selectedShape:shape,renderedShape:status.footprintShape,vertices:Number(view.footprintVertexCount||0),geometrySignature:view.geometrySignature||null,footprintTessellationStatus:view.footprintTessellationStatus||null,roofTessellationStatus:view.roofTessellationStatus||null,footprintCoverageTarget:view.footprintCoverageTarget??null,footprintCoverageActual:view.footprintCoverageActual??null,footprintAreaM2:view.footprintAreaM2??null,footprintInsetMethod:view.footprintGeometryValidation||null,buildingProfile:status.buildingProfile||null,message:msg};
    try{root.dispatchEvent(new CustomEvent('tvx:footprint-visual-repaired-v132',{detail:Object.assign({},last)}));}catch(_){}
    return true;
  }
  function schedule(reason,delay){seq++;var ticket=seq;if(timer)clearTimeout(timer);var shape=selected();last.state='QUEUED';last.selectedShape=shape;last.message='Finalizing 3D footprint preview · '+shape;setMessage('FINALIZING LIVE 3D FOOTPRINT · '+shape.toUpperCase()+'…','QUEUED');timer=setTimeout(function(){timer=0;if(ticket!==seq)return;reconcile(reason);},Number(delay)||900);}
  function relevant(t){return !!(t&&['engGeometry','engFloors','engUse','engLayoutStyle','engCoverage','engDimA','engDimB','engFloorHeight','tvxManualDimensionsEnabled','tvxManualDimA','tvxManualDimB','tvxManualFloorHeight','tvxManualCoverage'].indexOf(t.id)>=0);}
  function onInput(e){if(relevant(e&&e.target))schedule('input:'+e.target.id,950);}
  function onClick(e){var t=e&&e.target;if(!t)return;var b=t.closest&&t.closest('#engCalculate,#engRunScenario,#engReset,[data-goto="engineering"],#openEngineeringTop,#openEngineeringOverview');if(!b)return;schedule('action:'+(b.id||'open-engineering'),1000);}
  function init(){
    if(!$('page-engineering')||!$('engGeometry')||!$('engThreeModelStage'))return;
    document.addEventListener('input',onInput,true);document.addEventListener('change',onInput,true);document.addEventListener('click',onClick,true);
    var page=$('page-engineering');if(typeof MutationObserver!=='undefined'&&page){var mo=new MutationObserver(function(){if(page.classList&&page.classList.contains('active'))schedule('engineering-page-enter',700);});mo.observe(page,{attributes:true,attributeFilter:['class']});}
    schedule('initial-v132-reconciliation',1100);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  root.TERRAVEX_FOOTPRINT_VISUAL_REPAIR_V132={version:VERSION,refresh:function(){return reconcile('api-refresh');},schedule:function(){schedule('api-schedule',900);},getStatus:function(){return Object.assign({},last);}};
})(window);
