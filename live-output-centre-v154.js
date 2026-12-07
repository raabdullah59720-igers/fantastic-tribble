/* TERRAVEX v154 — replacement panel shell integration.
 * Reuses the single authoritative v153 live 3D runtime; this module never creates a renderer or RAF loop.
 */
(function(root){
 'use strict';
 if(!root||!root.document||root.TERRAVEX_LIVE_OUTPUT_CENTRE_V154)return;
 const doc=root.document,$=id=>doc.getElementById(id);
 const REQUIRED=['tvxEngineeringLiveOutputCentre','tvxDockSelectedDesign','tvxDockProjectContext','tvxV77MountStatus','tvxEngineeringOutputWorkflowSlot','tvxDockExportMassingDxf','tvxDockExportPlanDxf','tvxDockExportFullReport','tvxDesignViewerDockSlot','engRenderMode','engVisualFloor','engAutoRotate','engThreeModelStatus','tvxLive3dViewport','engThreeModelStage','engMassCanvas','engPlanCanvas','engDesignCatalogMonitor','tvxPdfCatalogOutputs'];
 let observer=null,resizeRaf=0,lastW=0,lastH=0,started=false;
 function status(text){const n=$('tvxV154RenderHealth');if(n)n.textContent=text;}
 function inspect(){
  const missing=REQUIRED.filter(id=>!$(id));
  const panel=$('tvxEngineeringLiveOutputCentre');
  if(!panel){status('PANEL NOT MOUNTED');return false;}
  if(missing.length){status('MISSING '+missing.length+' REQUIRED NODES');panel.dataset.tvxMountState='degraded';return false;}
  panel.dataset.tvxMountState='ready';
  const api=root.TERRAVEX_LIVE_3D_MONITOR;
  if(api&&typeof api.getStatus==='function'){
   let s=null;try{s=api.getStatus();}catch(_){}
   status(s&&s.rendered?'FPS '+Number(s.performance?.estimatedFps||0).toFixed(1)+' · '+(s.engine||'LIVE').toString().toUpperCase()+' · '+(s.mode||'MODEL').toString().toUpperCase():'RUNTIME READY · WAITING FOR MODEL');
  }else status('RUNTIME INITIALISING');
  return true;
 }
 function requestStableResize(){
  if(resizeRaf)return;
  resizeRaf=root.requestAnimationFrame(()=>{
   resizeRaf=0;
   const stage=$('engThreeModelStage'),viewport=$('tvxLive3dViewport');
   if(!stage||!viewport)return;
   const r=viewport.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height);
   if(w<80||h<80)return;
   if(Math.abs(w-lastW)<2&&Math.abs(h-lastH)<2)return;
   lastW=w;lastH=h;
   try{root.TERRAVEX_LIVE_3D_MONITOR?.requestResize?.();}catch(_){}
   const v=$('tvxV154ViewportHealth');if(v)v.textContent=w+' × '+h+' PX · RESIZE COALESCED';
  });
 }
 function mount(){
  if(started)return;started=true;
  const panel=$('tvxEngineeringLiveOutputCentre');if(!panel)return;
  inspect();
  const viewport=$('tvxLive3dViewport');
  if(typeof root.ResizeObserver==='function'&&viewport){
   observer=new root.ResizeObserver(()=>requestStableResize());observer.observe(viewport);
  }
  doc.addEventListener('visibilitychange',()=>{
   if(doc.hidden){status('PAUSED · TAB HIDDEN');return;}
   inspect();requestStableResize();
  });
  root.addEventListener('tvx:live3d-mode-changed',inspect);
  root.addEventListener('terravex:live3d-ready',()=>{inspect();requestStableResize();});
  root.addEventListener('terravex:design-selected',inspect);
  root.addEventListener('resize',requestStableResize,{passive:true});
  requestStableResize();
  // One deferred verification after the existing deferred renderer scripts have initialised.
  root.requestAnimationFrame(()=>{inspect();requestStableResize();});
 }
 const api={release:'v154.0.0-live-output-centre-rebuild',inspect,mount,requestResize:requestStableResize,getStatus:()=>({release:'v154.0.0-live-output-centre-rebuild',mounted:!!$('tvxEngineeringLiveOutputCentre')?.dataset.tvxMountState,requiredNodes:REQUIRED.length,missing:REQUIRED.filter(id=>!$(id))})};
 root.TERRAVEX_LIVE_OUTPUT_CENTRE_V154=api;
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(window);
