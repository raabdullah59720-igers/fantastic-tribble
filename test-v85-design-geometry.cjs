#!/usr/bin/env node
const fs=require('fs');const assert=require('assert');
const p=process.argv[2]||'../REPLACE_IN_PROJECT_ROOT/advanced-workbench.js';
const s=fs.readFileSync(p,'utf8');
const tests=[];function t(n,fn){try{fn();tests.push({n,ok:true})}catch(e){tests.push({n,ok:false,error:e.message})}}
t('V85 monitor runtime version',()=>assert(s.includes("version:'v85-design-geometry'")));
t('Catalog selection event regenerates live model',()=>assert(s.includes("addEventListener('terravex:design-catalog-selected'")));
t('Card selection stages preview composition immediately',()=>assert(s.includes('window.TERRAVEX_DESIGN_PREVIEW=staged.length?makeComposition(staged):null')));
t('Live monitor prioritizes staged preview',()=>assert(s.includes('function activeVisualDesign(){return window.TERRAVEX_DESIGN_PREVIEW||activeCatalogDesign()')));
t('Generate Output Pack commits preview state',()=>assert(s.includes('window.TERRAVEX_DESIGN_PREVIEW=null;const applyNote=applyToExistingStudio(composition)')));
t('All 32 building profiles represented',()=>{const names=['skyframe tower','ecovista residence','nova heights','skyline villa','urban horizon','harmony tower','nexora smart tower','greenpulse net zero building','aquashield flood resistant tower','moduflex modular residence','seismoguard earthquake resistant building','metrofusion mixed use complex','datavault center','agrosky tower','medicore hospital','edusphere campus','urbannest housing','logimax industrial hub','eldercare residence','terrapark complex','timbernova tower','rebuild adaptive complex','aeromax international airport','megamall commercial complex','pharmacore industrial facility','exposphere convention center','coldchain storage complex','titansport arena','grandvista hospitality tower','e motion mobility hub','aquapure treatment complex','civicone government complex'];for(const n of names)assert(s.toLowerCase().includes("'"+n+"':"),n)});
t('20 stair types mapped',()=>{for(const n of ['double helix','helical','spiral','floating','cantilever','u shaped','dog leg','l shaped','straight flight','scissor','mono stringer','zigzag','curved','geometric','open riser','winder','split','suspended','smart modular','glass'])assert(s.toLowerCase().includes(n.replace(/-/g,' '))||s.toLowerCase().includes(n),n)});
t('20 window types mapped',()=>{for(const n of ['panoramic','floor to ceiling','sliding','tilt and turn','casement','bay','bow','corner','frameless','electrochromic','skylight','clerestory','louver','pivot','folding','arched','circular','double glazed','acoustic','solar powered'])assert(s.toLowerCase().includes(n),n)});
t('Stair geometry generator used in monitor',()=>assert(s.includes('addStairGeometry(stairType')));
t('Window geometry generator used in monitor',()=>assert(s.includes('addWindowModule(edgeInfo[e]')));
t('2D plan stair shape geometry',()=>assert(s.includes('makeStairPlanFeature(cx,cy,w,h,stairStyle)')));
t('DXF plan emits variant stair paths',()=>assert(s.includes("for(const path of (f.paths||[]))")));
t('Geometry status exposes selected profile/stair/window',()=>['buildingProfile','staircaseType','windowType','geometrySignature'].forEach(k=>assert(s.includes(k))));
t('No change to 3D canvas stage ID',()=>assert(s.includes("el('engThreeModelStage')")));
t('No external renderer/CDN dependency introduced in monitor',()=>assert(!/import\s*\(|from\s*['"]three|cdnjs.*three/i.test(s.slice(0,s.indexOf('/* TERRAVEX V83 Engineering')))));
const pass=tests.filter(x=>x.ok).length;console.log(JSON.stringify({pass,total:tests.length,failed:tests.filter(x=>!x.ok)},null,2));if(pass!==tests.length)process.exit(1);
