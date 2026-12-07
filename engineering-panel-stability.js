/* TERRAVEX Engineering Panel Stability Patch v1.0
   Coalesces panel resize work and prevents observer feedback loops.
   The existing 3D preview already uses requestAnimationFrame with a 60 Hz
   render cadence; this patch does not replace its renderer or controls. */
(function(){
  'use strict';
  if(window.__TVX_ENGINEERING_PANEL_STABILITY_V1__) return;
  window.__TVX_ENGINEERING_PANEL_STABILITY_V1__ = true;

  const PANEL_ID = 'tvxEngineeringLiveOutputCentre';
  let panel = null, observer = null, raf = 0, lastWidth = -1, lastHeight = -1;
  let resizePending = false;

  function requestPreviewResize(){
    if(resizePending) return;
    resizePending = true;
    raf = requestAnimationFrame(function(){
      raf = 0;
      resizePending = false;
      if(!panel || !panel.isConnected || document.hidden) return;
      const rect = panel.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      // Ignore sub-pixel and height-only noise. Only real width changes require
      // a canvas re-measurement; this avoids ResizeObserver feedback oscillation.
      if(width < 120 || Math.abs(width-lastWidth) < 2) return;
      lastWidth = width;
      lastHeight = height;
      try {
        const monitor = window.TERRAVEX_LIVE_3D_MONITOR;
        if(monitor && typeof monitor.requestResize === 'function'){
          monitor.requestResize();
        } else {
          window.dispatchEvent(new Event('tvx:live3d-force-resize'));
        }
      } catch(e) {
        console.warn('[TVX panel stability] resize request failed:', e);
      }
    });
  }

  function attach(){
    const next = document.getElementById(PANEL_ID);
    if(!next || next === panel) return;
    if(observer) observer.disconnect();
    panel = next;
    lastWidth = -1;
    lastHeight = -1;
    if('ResizeObserver' in window){
      observer = new ResizeObserver(function(entries){
        if(!entries || !entries.length) return;
        requestPreviewResize();
      });
      observer.observe(panel);
    }
    requestPreviewResize();
  }

  function scheduleAttach(){
    requestAnimationFrame(attach);
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', scheduleAttach, {once:true});
  } else scheduleAttach();

  // Engineering view may mount/reparent its output centre after navigation.
  const mountObserver = new MutationObserver(function(){
    if(!panel || !panel.isConnected || !document.getElementById(PANEL_ID)){
      scheduleAttach();
    }
  });
  mountObserver.observe(document.documentElement, {childList:true,subtree:true});

  document.addEventListener('visibilitychange', function(){
    if(!document.hidden) scheduleAttach();
  });
  document.addEventListener('click', function(event){
    const trigger = event.target && event.target.closest &&
      event.target.closest('[data-page="engineering"],[data-goto="engineering"],#openEngineeringTop');
    if(trigger){
      requestAnimationFrame(function(){requestAnimationFrame(attach);});
    }
  }, true);

  window.TERRAVEX_ENGINEERING_PANEL_STABILITY = {
    version: '1.0.0',
    targetRenderRate: 60,
    getStatus: function(){
      return {
        panelMounted: !!(panel && panel.isConnected),
        resizeObserver: !!observer,
        resizePending: resizePending,
        panelWidth: panel ? Math.round(panel.getBoundingClientRect().width) : 0,
        panelHeight: panel ? Math.round(panel.getBoundingClientRect().height) : 0,
        renderCadence: 'Existing 3D renderer: requestAnimationFrame, capped at 60 rendered frames/sec'
      };
    },
    refresh: function(){ lastWidth = -1; requestPreviewResize(); }
  };
})();
