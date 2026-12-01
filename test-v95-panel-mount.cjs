'use strict';
const assert=require('node:assert/strict');
const engine=require('./engineering-design-optimization-v95.js');
const v92=require(process.env.TERRAVEX_V92_SOLVER_PATH||'./engineering-structural-analysis-engine-v92.js');
class Element {
 constructor(id=''){this.id=id;this.value='';this.textContent='';this.innerHTML='';this.className='';this.dataset={};this.listeners={};this.disabled=false;this.children=[];this.classList={contains:()=>false};}
 addEventListener(type,fn){this.listeners[type]=fn;}
 appendChild(x){this.children.push(x);}
 remove(){}
}
const nodes={};
const host=new Element('page-aecworkbench');host.classList={contains:()=>false};nodes['page-aecworkbench']=host;
const document={
 getElementById:id=>nodes[id]||null,
 createElement:tag=>new Element(tag),
};
const root={document,TERRAVEX_STRUCTURAL_ANALYSIS_V92:{...v92,getModel:()=>v92.defaultDemo()},addEventListener(){},setTimeout,URL:{},};
const originalAppend=host.appendChild.bind(host);
host.appendChild=panel=>{originalAppend(panel);for(const m of panel.innerHTML.matchAll(/\bid="([^"]+)"/g)){const id=m[1];if(!nodes[id])nodes[id]=new Element(id);}for(const m of panel.innerHTML.matchAll(/<input\b[^>]*\bid="([^"]+)"[^>]*\bvalue="([^"]*)"/g)){if(nodes[m[1]])nodes[m[1]].value=m[2];}};
const api=engine.mount(root);
assert.ok(api&&api.version==='95.0.0');
assert.ok(nodes.tvxV95OptimizationPanel===undefined || host.children.some(x=>x.id==='tvxV95OptimizationPanel'));
assert.equal(nodes.tvxV95HealthRun.textContent,'');
nodes.tvxV95DeflectionRatio.value='360';nodes.tvxV95AllowableStress.value='250';
const baseline=api.runBaseline();
assert.equal(baseline.combinations,3);
assert.equal(nodes.tvxV95Status.textContent,'BASELINE ANALYSIS COMPLETE · SCREENING ONLY');
(async()=>{
 const out=await api.runSweep();
 assert.equal(out.candidateCount,7);assert.ok(out.best);
 assert.match(nodes.tvxV95OptimizationProgress.textContent,/7 candidates evaluated/);
 assert.ok(nodes.tvxV95OptimizationRows.innerHTML.includes('MEETS_USER_CRITERIA'));
 assert.ok(nodes.tvxV95Risks.innerHTML.includes('DEFLECTION_LIMIT_EXCEEDED'));
 // Changing user limits must invalidate comparison/optimization results before new scenarios are evaluated.
 nodes.tvxV95DeflectionRatio.value='300';const alt=api.runCustomScenario();const snapshot=api.getData();assert.equal(snapshot.criteria.deflectionRatio,300);assert.equal(snapshot.scenarios.length,1);assert.equal(snapshot.optimization,null);assert.ok(alt.metrics.deflectionLimitM>baseline.metrics.deflectionLimitM);
 console.log('TERRAVEX v95 PANEL MOUNT / BASELINE / SWEEP INTEGRATION: PASS');
 console.log(JSON.stringify({version:api.version,baselineStatus:baseline.status,sweepCandidates:out.candidateCount,feasibleCandidates:out.feasibleCount,bestScale:out.best.scale,criteriaResetScenarioCount:snapshot.scenarios.length}));
})().catch(e=>{console.error(e.stack||e);process.exit(1);});
