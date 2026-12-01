'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../REPLACE_IN_PROJECT_ROOT');
const comp=fs.readFileSync(path.join(root,'engineering-project-component-studio.js'),'utf8');
const ws=fs.readFileSync(path.join(root,'engineering-project-workspace.js'),'utf8');
const adv=fs.readFileSync(path.join(root,'advanced-workbench.js'),'utf8');
let n=0;function t(label,fn){fn();n++;console.log(`PASS ${n}: ${label}`);}
t('Door/Window/Stair are separate monitor definitions',()=>{
  for(const marker of ['DOOR COMPONENT MONITOR','WINDOW COMPONENT MONITOR','STAIR COMPONENT MONITOR']) assert.ok(comp.includes(marker),marker);
});
t('Each component has its own upload and independent source selection',()=>{
  assert.ok(comp.includes('data-cps-upload=\"${key}\"')); assert.ok(comp.includes('data-cps-source=\"${key}\"')); assert.ok(comp.includes('data-cps-card=\"${key}\"'));
});
t('Upload reuses existing Workspace addFiles pipeline',()=>assert.ok(comp.includes('await api.addFiles(list)')));
t('Schedule requires user Save and explicitly labels review status',()=>{
  assert.ok(comp.includes('USER_CONFIRMED_DIMENSIONS'));
  assert.ok(comp.includes('ENGINEER_REVIEW_REQUIRED'));
  assert.ok(comp.includes('UNSAVED_EDITS_NOT_INCLUDED_IN_REPORT'));
});
t('DXF extents require unit calibration and are only a user-confirmed suggestion',()=>{
  assert.ok(comp.includes('Drawing unit → mm'));
  assert.ok(comp.includes('EXTENT SUGGESTION · NOT VERIFIED'));
  assert.ok(comp.includes('USER_SELECTED_DXF_PATH_EXTENTS_AND_CONFIRMED'));
});
t('Component monitor exposes report section and schedule API',()=>{
  assert.ok(comp.includes('getSchedule,getStatus'));
  assert.ok(comp.includes('renderReportSection:'));
});
t('Workspace HTML / JSON report carry site and component schedules',()=>{
  assert.ok(ws.includes('TERRAVEX_PROJECT_COMPONENT_STUDIO?.renderReportSection?.()'));
  assert.ok(ws.includes('componentSchedules:window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.getSchedule?.()'));
  assert.ok(ws.includes('siteAssessment:window.TERRAVEX_SITE_ASSESSMENT?.getReportData?.()'));
});
t('Civil Engineering main report carries schedules and optional site evidence',()=>{
  assert.ok(adv.includes('componentScheduleHtml=window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.renderReportSection?.()'));
  assert.ok(adv.includes('componentDimensionSchedules:window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.getSchedule?.()'));
});
t('Engineering Studio design and composed design reports carry schedules',()=>{
  assert.ok(adv.includes('componentScheduleSectionHtml=window.TERRAVEX_PROJECT_COMPONENT_STUDIO?.renderReportSection?.()'));
});
console.log(`COMPONENT / REPORT INTEGRATION QA: ${n}/${n} PASS`);
