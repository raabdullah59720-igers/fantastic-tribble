const fs=require('fs'),path=require('path'),assert=require('assert');
const root=__dirname;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'advanced-workbench.css'),'utf8');
const workbench=fs.readFileSync(path.join(root,'advanced-workbench.js'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const rebar=fs.readFileSync(path.join(root,'reinforcement-detail-studio.js'),'utf8');
const checks=[];
const has=(v,m)=>{assert.ok(v.includes(m),`Missing: ${m}`);checks.push(m)};
const pos=(s,m)=>s.indexOf(m);
// All three monitors are in source order and have one unique host each.
for(const id of ['engThreeModelStage','engPlanCanvas','tvxRebarMonitor']) assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1,`${id} must exist exactly once`),checks.push(id+' unique');
assert.ok(pos(html,'id="engThreeModelStage"')<pos(html,'id="engPlanCanvas"')&&pos(html,'id="engPlanCanvas"')<pos(html,'id="tvxRebarMonitor"'));checks.push('03A → 03B → 03C source order');
assert.ok(!/id="tvxRebarMonitor"[^>]*hidden/.test(html));checks.push('03C not initially hidden');
// Runtime dock insertion order must preserve monitor sequence.
const dockFn=workbench.slice(workbench.indexOf('function dockExistingEngineeringViews'),workbench.indexOf('function updateOutputDock'));
assert.ok(dockFn.indexOf("appendChild(visualCard)")<dockFn.indexOf("appendChild(planCard)")&&dockFn.indexOf("appendChild(planCard)")<dockFn.indexOf("appendChild(rebarCard)"));checks.push('runtime dock order');
// Mobile CSS override must come after old mobile display:none / plan display:none rules.
const fix=css.indexOf('v69.1 hotfix: keep the three engineering monitors visible');assert.ok(fix>0);const oldHide=css.lastIndexOf('.tvx-pdf-cat-dock{display:none');assert.ok(oldHide<fix,'hotfix must override prior hide rule');
for(const s of ['#tvxDesignOutputDock.tvx-pdf-cat-dock','display:block!important','#tvxDesignViewerDockSlot .eng-plan-card{display:block!important;}','#tvxDesignViewerDockSlot #tvxRebarMonitor{display:grid!important;visibility:visible!important;}'])has(css.slice(fix),s);
assert.ok(css.indexOf('#tvxDesignViewerDockSlot .eng-plan-card{display:block!important;}')>fix);checks.push('03B mobile visibility restored');
has(html,'reinforcement-detail-studio.css?v=69.1');has(html,'reinforcement-detail-studio.js?v=69.1');
has(sw,"terravex-apex-shell-v69-1");has(sw,'./reinforcement-detail-studio.js');has(sw,'./reinforcement-detail-studio.css');
has(rebar,"$('tvxRebarMonitor')");
has(html,'engineer-specified reinforcement detailing / BBS documentation only');
console.log(JSON.stringify({status:'PASS',checks:checks.length,checks},null,2));
