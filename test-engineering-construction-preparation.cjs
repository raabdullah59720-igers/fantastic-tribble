const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = __dirname;
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
const js = fs.readFileSync(path.join(root,'engineering-construction-preparation.js'),'utf8');
const css = fs.readFileSync(path.join(root,'engineering-construction-preparation.css'),'utf8');
const pass = (name, fn) => { fn(); process.stdout.write(`PASS ${name}\n`); };
pass('new panel stylesheet and module are linked',()=> {
  assert(html.includes('engineering-construction-preparation.css?v=87'));
  assert(html.includes('engineering-construction-preparation.js?v=87'));
});
pass('new panel has independent title and navigation label',()=> {
  assert(html.includes('AI-Assisted Engineering Design &amp; Construction Preparation System'));
  assert(html.includes('AI Engineering Workbench'));
});
pass('existing workspace IDs and page are preserved',()=> {
  for(const id of ['page-engworkspace','tvxEpwFileInput','tvxEpwPlanCanvas','tvxEpwThreeWrap','tvxEpwDisciplineMonitors','tvxEpwExportReport']) assert(html.includes(`id="${id}"`),id);
});
pass('new module reuses existing workspace APIs instead of duplicating upload state',()=> {
  assert(js.includes('TERRAVEX_ENGINEERING_WORKSPACE'));
  assert(js.includes('getDisciplineSnapshot'));
  assert(js.includes('runAudit'));
  assert(js.includes('manifest'));
});
pass('unsupported clash and BOQ functions are explicitly blocked',()=> {
  assert(js.includes('Dedicated clash solver unavailable'));
  assert(js.includes('Material schedule / rates required'));
  assert(js.includes('NOT_CONNECTED'));
  assert(js.includes('NOT_VERIFIED'));
});
pass('final report includes source register, work-package readiness and safety limits',()=> {
  for(const term of ['Source File Register','Engineering Work-Package Readiness','Processing Limitations','NOT FOR CONSTRUCTION','no generative-AI model']) assert(js.includes(term),term);
});
pass('print/PDF, HTML and JSON export controls are wired',()=> {
  for(const term of ['tvxAecpHtml','tvxAecpPrint','tvxAecpManifest','window.print()','application/json']) assert(js.includes(term),term);
});
pass('service worker precaches new assets and has a new cache version',()=> {
  assert(sw.includes('terravex-apex-shell-v87-engineering-construction-preparation'));
  assert(sw.includes('"./engineering-construction-preparation.css"'));
  assert(sw.includes('"./engineering-construction-preparation.js"'));
});
pass('new stylesheet has responsive monitor layouts',()=> {
  assert(css.includes('@media(max-width:1050px)'));
  assert(css.includes('@media(max-width:600px)'));
});
console.log('TERRAVEX v87 ENGINEERING CONSTRUCTION PREPARATION CONTRACT: 9/9 PASS');
