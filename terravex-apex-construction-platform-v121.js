/* TERRAVEX APEX CONSTRUCTION PLATFORM v121
 * Local-first project delivery workspace integration.
 * This module does not claim server authentication, cloud database, IFC geometry clash detection,
 * code certification, or automatic professional engineering approval.
 */
(function (root) {
  'use strict';
  if (!root || !root.document) return;

  const VERSION = '122.0.0';
  const STORE_KEY = 'terravex:apex-construction:v121'; // Preserve the v121 local data namespace for backward compatibility.
  const ACTIVE_KEY = 'terravex:apex:active-project-id';
  const DB_NAME = 'terravex-apex-construction-v121';
  const DB_VERSION = 1;
  const MAX_FILE_BYTES = 50 * 1024 * 1024;
  const ALLOWED_EXT = new Set(['pdf','dwg','dxf','ifc','rvt','xlsx','csv','png','jpg','jpeg','zip']);
  const $ = id => root.document.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = prefix => (prefix || 'ID') + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,7).toUpperCase();
  const isoNow = () => new Date().toISOString();
  const fmt = n => Number.isFinite(Number(n)) ? Number(n).toLocaleString(undefined,{maximumFractionDigits:2}) : '—';
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const safe = (value, fallback='') => String(value == null ? fallback : value).trim();
  const jsonClone = obj => JSON.parse(JSON.stringify(obj));
  const droppedUploadFiles = new WeakMap();

  const ROLE_OPTIONS = [
    ['project_manager','Project Manager'],['engineer','Engineer'],['qs_manager','Commercial / QS Manager'],
    ['procurement_manager','Procurement Manager'],['site_supervisor','Site Supervisor'],['qa_manager','QA/QC Manager'],
    ['hse_manager','HSE Manager'],['director','Project Director'],['viewer','Viewer']
  ];
  const APPROVER_ROLES = new Set(['project_manager','engineer','qs_manager','qa_manager','hse_manager','director']);

  const WORKSPACES = [
    {id:'pm',page:'pmp',title:'01 / PROJECT MANAGEMENT & PLANNING',subtitle:'Project registration, scope, WBS, milestone, indicative CPM, planned-versus-actual progress and earned-value indicators.',button:'Add WBS / milestone record',kind:'WBS / milestone',fields:[
      {key:'code',label:'WBS / Milestone ID',required:true},{key:'activity',label:'Activity / Milestone',required:true},{key:'predecessor',label:'Predecessor WBS ID'},
      {key:'durationDays',label:'Duration (calendar days)',type:'number',min:0,step:1,required:true},{key:'plannedStart',label:'Planned start',type:'date'},{key:'plannedFinish',label:'Planned finish',type:'date'},
      {key:'plannedProgress',label:'Planned progress (%)',type:'number',min:0,max:100,step:1,value:0},{key:'actualProgress',label:'Actual progress (%)',type:'number',min:0,max:100,step:1,value:0},
      {key:'delayDays',label:'Delay (calendar days)',type:'number',min:0,step:1,value:0},{key:'forecastFinish',label:'Forecast finish date',type:'date'},{key:'recoveryAction',label:'Delay / recovery action'},
      {key:'budget',label:'Budget / planned value',type:'number',min:0,step:.01,value:0},{key:'actualCost',label:'Actual cost to date',type:'number',min:0,step:.01,value:0},{key:'owner',label:'Responsible owner'}
    ],columns:['code','activity','durationDays','delayDays','plannedProgress','actualProgress','forecastFinish','budget','actualCost','status']},
    {id:'qs',page:'qs',title:'02 / COMMERCIAL & QUANTITY SURVEYING',subtitle:'BOQ and cost records, rate build-ups, tender/quotation/variation/cash-flow entries and manually mapped 5D cost data.',button:'Add commercial line',kind:'BOQ / commercial line',fields:[
      {key:'recordType',label:'Record type',type:'select',options:['BOQ','Tender','Quotation','Variation Order','Cash Flow','Rate Analysis'],value:'BOQ'},
      {key:'itemCode',label:'Item / BOQ code',required:true},{key:'elementRef',label:'BIM element / location reference'},{key:'description',label:'Description',required:true},
      {key:'quantity',label:'Quantity',type:'number',min:0,step:.001,value:0},{key:'unit',label:'Unit',value:'m3'},
      {key:'materialRate',label:'Material rate',type:'number',min:0,step:.01,value:0},{key:'labourRate',label:'Labour rate',type:'number',min:0,step:.01,value:0},
      {key:'equipmentRate',label:'Equipment rate',type:'number',min:0,step:.01,value:0},{key:'status',label:'Commercial status',type:'select',options:['Draft','Submitted','Quoted','Approved','Rejected','Paid','Pending'],value:'Draft'}
    ],columns:['recordType','itemCode','description','quantity','unit','totalRate','amount','status']},
    {id:'proc',page:'procurement',title:'03 / PROCUREMENT & INVENTORY MANAGEMENT',subtitle:'Material requests, RFQs, supplier quotations, POs, GRNs, stock movements, certificate and batch traceability.',button:'Add procurement / stock transaction',kind:'Procurement transaction',fields:[
      {key:'transactionType',label:'Transaction type',type:'select',options:['Material Request','RFQ','Quotation','Purchase Order','GRN','Stock Issue','Material Return','Certificate'],value:'Material Request'},
      {key:'material',label:'Material / item',required:true},{key:'supplier',label:'Supplier / source'},{key:'reference',label:'MR / RFQ / PO / GRN reference'},
      {key:'quantity',label:'Quantity',type:'number',min:0,step:.001,value:0},{key:'unit',label:'Unit',value:'pcs'},{key:'unitRate',label:'Unit rate',type:'number',min:0,step:.01,value:0},{key:'reorderLevel',label:'Reorder / minimum stock level',type:'number',min:0,step:.001,value:0},
      {key:'batch',label:'Batch / lot number'},{key:'certificate',label:'Test certificate reference'},{key:'warehouse',label:'Warehouse / storage location'},{key:'status',label:'Status',type:'select',options:['Draft','Requested','Quoted','Ordered','Received','Issued','Returned','On Hold'],value:'Draft'}
    ],columns:['transactionType','material','supplier','quantity','unit','unitRate','batch','status']},
    {id:'site',page:'siteops',title:'04 / CONSTRUCTION SITE OPERATIONS',subtitle:'Daily site diary, work progress, floor/zone activity, workforce/equipment, delays, evidence and provenance-aware digital-twin observations.',button:'Add daily site / progress record',kind:'Site report',fields:[
      {key:'reportDate',label:'Report date',type:'date',required:true},{key:'floorZone',label:'Floor / zone / location',required:true},{key:'activity',label:'Construction activity',required:true},
      {key:'completedQty',label:'Completed quantity',type:'number',min:0,step:.001,value:0},{key:'unit',label:'Unit',value:'m2'},{key:'workforce',label:'Workforce count',type:'number',min:0,step:1,value:0},
      {key:'crewAttendance',label:'Crew / attendance reference'},{key:'labourAllocation',label:'Labour allocation by trade / shift'},{key:'equipment',label:'Equipment deployed'},{key:'delayHours',label:'Delay (hours)',type:'number',min:0,step:.5,value:0},{key:'progress',label:'Activity progress (%)',type:'number',min:0,max:100,step:1,value:0},
      {key:'dataSource',label:'Evidence provenance',type:'select',options:['Measured / instrument reading','Photo / survey evidence','Supervisor reported','Imported record','Simulation','Forecast'],value:'Supervisor reported'},
      {key:'evidenceRef',label:'Evidence / sensor / survey reference'},{key:'notes',label:'Site diary notes',type:'textarea'}
    ],columns:['reportDate','floorZone','activity','completedQty','unit','workforce','delayHours','dataSource']},
    {id:'qa',page:'qaqc',title:'05 / QA/QC & INSPECTION MANAGEMENT',subtitle:'ITP, WIR, MIR, NCR, CAPA, concrete/material tests, laboratory records, checklists, snag and approval workflow.',button:'Add quality / inspection record',kind:'QA/QC record',fields:[
      {key:'recordType',label:'Record type',type:'select',options:['ITP','WIR','MIR','NCR','CAPA','Concrete Test','Material Test','Lab Test','Checklist','Snag'],value:'WIR'},
      {key:'reference',label:'WIR / MIR / NCR / Test reference',required:true},{key:'location',label:'Location / element'},{key:'inspection',label:'Inspection / test description',required:true},
      {key:'criteria',label:'Acceptance criteria / specification'},{key:'result',label:'Result',type:'select',options:['Not inspected','Pass','Conditional','Fail','Not Applicable'],value:'Not inspected'},
      {key:'testValue',label:'Test result value / unit'},{key:'owner',label:'Responsible / action owner'},{key:'dueDate',label:'Due date',type:'date'},
      {key:'status',label:'Workflow status',type:'select',options:['Draft','Requested','Under Review','Approved','Rejected','Open','Closed'],value:'Draft'}
    ],columns:['recordType','reference','location','inspection','result','owner','dueDate','status']},
    {id:'hse',page:'hse',title:'06 / HSE & SAFETY MANAGEMENT',subtitle:'Hazard/risk registers, JSA/JHA, permits, PPE, toolbox meetings, incident/near-miss reporting, emergency and stop-work tracking.',button:'Add HSE / permit / risk record',kind:'HSE record',fields:[
      {key:'recordType',label:'Record type',type:'select',options:['Hazard','Risk Assessment','JSA','JHA','Work-at-Height Permit','Excavation Permit','Scaffolding Inspection','Electrical Permit','Hot Work Permit','Confined Space Permit','Toolbox Meeting','Incident','Near Miss','Emergency Response','STOP WORK'],value:'Hazard'},
      {key:'reference',label:'Reference / permit number'},{key:'task',label:'Task / activity',required:true},{key:'hazard',label:'Hazard / incident description',required:true},
      {key:'likelihood',label:'Likelihood (1–5)',type:'number',min:1,max:5,step:1,value:3},{key:'severity',label:'Severity (1–5)',type:'number',min:1,max:5,step:1,value:3},
      {key:'controls',label:'Controls / PPE / isolation measures',type:'textarea'},{key:'owner',label:'Responsible person'},{key:'status',label:'Status',type:'select',options:['Open','Controls Pending','Permit Requested','Approved','Stopped','Investigating','Closed'],value:'Open'}
    ],columns:['recordType','reference','task','hazard','riskScore','owner','status']},
    {id:'mep',page:'mepfire',title:'07 / MEP & FIRE ENGINEERING',subtitle:'Preliminary electrical, HVAC, plumbing, stormwater and fire-system engineering input register with explicit assumptions and unit checks.',button:'Run / save preliminary MEP analysis',kind:'MEP analysis',fields:[
      {key:'discipline',label:'Discipline',type:'select',options:['Electrical','HVAC / Mechanical','Plumbing','Fire Protection','Stormwater'],value:'Electrical'},
      {key:'analysis',label:'Analysis type',type:'select',options:['Connected Load','3-Phase Current','Distribution Board Schedule','Single-Line Diagram','Cable Sizing','Voltage Drop','Earthing and Bonding','Lightning Protection','Generator / Transformer Sizing','HVAC Cooling Estimate','Duct Sizing','Ventilation Estimate','Equipment Selection','Water Demand','Water Tank Volume','Pipe Sizing','Pump Duty Input','Sewerage / Wastewater','Stormwater Input','Fire Sprinkler System','Fire Hydrant / Pump','Fire Water Storage','Smoke Control / Compartmentation','Emergency Lighting'],value:'Connected Load'},
      {key:'inputA',label:'Input A (load kW / area m² / occupants)',type:'number',step:.01,value:0},{key:'inputB',label:'Input B (voltage V / W/m² / L/person/day)',type:'number',step:.01,value:0},
      {key:'inputC',label:'Input C (power factor / length m / days)',type:'number',step:.01,value:1},{key:'notes',label:'Design assumptions / code edition / source',type:'textarea',required:true},
      {key:'status',label:'Review status',type:'select',options:['PROVISIONAL','CONDITIONAL','BLOCKED','Submitted for review'],value:'PROVISIONAL'}
    ],columns:['discipline','analysis','inputA','inputB','inputC','computedResult','status']},
    {id:'bim',page:'bimcoord',title:'08 / BIM & CONSTRUCTION COORDINATION',subtitle:'IFC intake inventory, model revision register, manual clash/clearance issues, RFI, BCF exchange references and coordination decisions.',button:'Add BIM coordination issue',kind:'BIM issue / coordination record',fields:[
      {key:'recordType',label:'Record type',type:'select',options:['Clash issue','Clearance issue','RFI','BCF issue reference','Drawing coordination','Model revision','Element inspection','2D vs 3D review'],value:'Clash issue'},
      {key:'disciplineA',label:'Discipline A',type:'select',options:['Architecture','Structure','Electrical','Mechanical','Plumbing','Fire','Civil'],value:'Architecture'},
      {key:'disciplineB',label:'Discipline B',type:'select',options:['Architecture','Structure','Electrical','Mechanical','Plumbing','Fire','Civil'],value:'Structure'},
      {key:'elementGuid',label:'Element GUID / drawing reference'},{key:'location',label:'Level / grid / location'},{key:'description',label:'Issue / RFI description',required:true},
      {key:'severity',label:'Priority',type:'select',options:['Low','Medium','High','Critical'],value:'Medium'},{key:'assignedTo',label:'Assigned to'},{key:'status',label:'Status',type:'select',options:['Open','Assigned','In Review','Resolved','Accepted Risk','Closed'],value:'Open'}
    ],columns:['recordType','disciplineA','disciplineB','elementGuid','location','severity','assignedTo','status']},
    {id:'handover',page:'handover',title:'09 / HANDOVER & FACILITY MANAGEMENT',subtitle:'As-built drawing register, assets, warranties, O&M manuals, testing/commissioning, defects-liability and maintenance records.',button:'Add asset / handover / FM record',kind:'Handover / FM record',fields:[
      {key:'recordType',label:'Record type',type:'select',options:['Asset Register','As-Built Drawing','O&M Manual','Warranty','Commissioning','Final Inspection','Defect','Defects Liability','Preventive Maintenance','Corrective Maintenance','Maintenance History'],value:'Asset Register'},
      {key:'assetTag',label:'Asset tag / document reference',required:true},{key:'description',label:'Asset / document / defect description',required:true},{key:'location',label:'Location / floor / zone'},
      {key:'manufacturer',label:'Manufacturer / contractor'},{key:'serial',label:'Serial / model number'},{key:'installDate',label:'Installation / issue date',type:'date'},
      {key:'warrantyEnd',label:'Warranty end date',type:'date'},{key:'nextMaintenance',label:'Next maintenance / due date',type:'date'},{key:'status',label:'Status',type:'select',options:['Draft','Pending','Commissioning','Accepted','Warranty Active','Due','Overdue','Closed'],value:'Pending'}
    ],columns:['recordType','assetTag','description','location','manufacturer','warrantyEnd','nextMaintenance','status']}
  ];

  let dbPromise = null;
  function openDb() {
    if (!('indexedDB' in root)) return Promise.reject(new Error('IndexedDB is not available in this browser.'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve,reject)=>{
      const req = root.indexedDB.open(DB_NAME,DB_VERSION);
      req.onupgradeneeded = () => { const db=req.result; if(!db.objectStoreNames.contains('files')) db.createObjectStore('files',{keyPath:'id'}); };
      req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error||new Error('IndexedDB open failed.'));
    });
    return dbPromise;
  }
  async function putBlob(id,file,projectId) {
    const db=await openDb();
    return new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put({id,projectId,name:file.name,type:file.type||'',size:file.size,blob:file,storedAt:isoNow()});tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error||new Error('Document storage failed.'));});
  }
  async function deleteBlob(id) {
    try { const db=await openDb(); await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);}); } catch (_) {}
  }
  async function getBlob(id) {
    const db=await openDb(); return new Promise((resolve,reject)=>{const tx=db.transaction('files','readonly'),req=tx.objectStore('files').get(id);req.onsuccess=()=>resolve(req.result?.blob||null);req.onerror=()=>reject(req.error);});
  }
  function blankState() { return {schema:1,projects:[],activeProjectId:null,role:'project_manager',audit:[],jobs:[],approvals:[],settings:{mode:'hybrid'}}; }
  function loadState() {
    try { const raw=JSON.parse(root.localStorage.getItem(STORE_KEY)||'null'); if(raw&&Array.isArray(raw.projects)) return Object.assign(blankState(),raw); } catch (_) {}
    return blankState();
  }
  let state=loadState();
  function persist() {
    try { root.localStorage.setItem(STORE_KEY,JSON.stringify(state)); root.localStorage.setItem(ACTIVE_KEY,state.activeProjectId||''); return true; }
    catch (e) { notice('Local browser storage is full or unavailable. Export a project backup and remove unneeded records.','warn'); return false; }
  }
  function activeProject() { return state.projects.find(p=>p.id===state.activeProjectId)||null; }
  function ensureProjectShape(p) {
    if(!p.records||typeof p.records!=='object')p.records={};
    if(!Array.isArray(p.documents))p.documents=[];
    if(!Array.isArray(p.engineeringInputs))p.engineeringInputs=[];
    if(!Array.isArray(p.sustainability))p.sustainability=[];
    for(const w of WORKSPACES) if(!Array.isArray(p.records[w.id]))p.records[w.id]=[];
    return p;
  }
  state.projects.forEach(ensureProjectShape);
  if(!state.activeProjectId && state.projects[0]) state.activeProjectId=state.projects[0].id;
  function audit(action,detail,projectId) {
    state.audit.unshift({id:uid('AUD'),at:isoNow(),projectId:projectId||state.activeProjectId||null,actor:state.role,action,detail:safe(detail)});
    state.audit=state.audit.slice(0,500); persist();
  }
  function notice(message,kind='info') {
    const el=$('toast'); if(el){el.textContent=message;el.classList.add('show');el.dataset.kind=kind;root.clearTimeout(notice.timer);notice.timer=root.setTimeout(()=>el.classList.remove('show'),4200);}
    const footer=$('footerStatus'); if(footer)footer.textContent=message;
  }
  function setActiveProject(id) {
    if(id&&!state.projects.some(p=>p.id===id))return;
    state.activeProjectId=id||null; persist(); audit('ACTIVE_PROJECT_CHANGED',id||'No active project'); renderAll();
    try{root.dispatchEvent(new CustomEvent('terravex:project-context-changed',{detail:{projectId:id||null,project:activeProject()?jsonClone(activeProject()):null}}));}catch(_){}
  }
  function task(name,detail,projectId) {
    const job={id:uid('JOB'),name,detail:safe(detail),projectId:projectId||state.activeProjectId,status:'QUEUED',createdAt:isoNow(),updatedAt:isoNow(),result:null};
    state.jobs.unshift(job);state.jobs=state.jobs.slice(0,100);if(!persist()){job.status='FAILED';job.result='Could not persist local task queue (storage unavailable or quota exceeded).';persist();renderJobs();return job;}renderJobs();
    root.setTimeout(()=>{
      const j=state.jobs.find(x=>x.id===job.id);if(!j)return;j.status='RUNNING';j.updatedAt=isoNow();persist();renderJobs();
      root.setTimeout(()=>{const x=state.jobs.find(y=>y.id===job.id);if(!x)return;x.status='COMPLETED';x.result='Local workflow event recorded. No external API / cloud service was called.';x.updatedAt=isoNow();persist();renderJobs();audit('WORKFLOW_COMPLETED',x.name+': '+x.detail,x.projectId);},180);
    },80);
    return job;
  }
  function createProject(data) {
    const name=safe(data.name); if(!name)throw new Error('Project name is required.');
    let id;do{id='TVX-'+new Date().getFullYear()+'-'+Math.random().toString(36).slice(2,8).toUpperCase();}while(state.projects.some(x=>x.id===id));
    const previousProjects=state.projects.slice(),previousActive=state.activeProjectId;
    const p=ensureProjectShape({id,name,client:safe(data.client),contract:safe(data.contract),location:safe(data.location),scope:safe(data.scope),startDate:safe(data.startDate),endDate:safe(data.endDate),budget:Number(data.budget)||0,currency:safe(data.currency,'BDT'),createdAt:isoNow(),createdBy:state.role,revision:1,records:{},documents:[],engineeringInputs:[],sustainability:[]});
    state.projects.unshift(p);state.activeProjectId=id;
    if(!persist()){state.projects=previousProjects;state.activeProjectId=previousActive;throw new Error('Project registration was not saved. Browser storage is unavailable or full; free storage and retry.');}
    audit('PROJECT_REGISTERED',id+' · '+name,id);task('PROJECT_INITIALIZED','Shared project record created',id);renderAll();
    try{root.dispatchEvent(new CustomEvent('terravex:project-context-changed',{detail:{projectId:id,project:jsonClone(p)}}));}catch(_){}
    return p;
  }
  function requireProject() { const p=activeProject(); if(!p)throw new Error('Create/select a project first in Project Management.'); return ensureProjectShape(p); }
  function num(v,d=0){const n=Number(v);return Number.isFinite(n)?n:d;}
  function computeMep(row) {
    const a=num(row.inputA),b=num(row.inputB),c=num(row.inputC,1);let result='NOT CALCULATED';
    switch(row.analysis){
      case 'Connected Load': result=fmt(a)+' kW (user-entered connected load)';break;
      case '3-Phase Current': result=b>0&&c>0?fmt(a*1000/(Math.sqrt(3)*b*c))+' A (balanced 3-phase estimate)':'BLOCKED · voltage and PF must be positive';break;
      case 'Voltage Drop': result='BLOCKED · conductor resistance/reactance, cable material, installation method, operating temperature and verified route length are required';break;
      case 'HVAC Cooling Estimate': result=fmt(a*b/1000)+' kW cooling (area × user-entered W/m²)';break;
      case 'Ventilation Estimate': result='BLOCKED · occupancy, outdoor-air rate, room volume, ACH / design criterion and units must be entered and checked';break;
      case 'Water Demand': result=fmt(a*b/1000)+' m³/day (occupants × L/person/day)';break;
      case 'Water Tank Volume': result=fmt(a*c)+' m³ (daily demand × storage days; enter m³/day and days)';break;
      case 'Pump Duty Input': result='INPUT REGISTER ONLY · flow/head/efficiency check not implemented';break;
      case 'Stormwater Input': result='INPUT REGISTER ONLY · catchment / rainfall / runoff design not implemented';break;
      case 'Fire System Review': case 'Fire Sprinkler System': case 'Fire Hydrant / Pump': case 'Fire Water Storage': case 'Smoke Control / Compartmentation': case 'Emergency Lighting': result='PARTIAL · review register only; fire-system hydraulic / smoke-control / life-safety sizing is not implemented';break;
      case 'Distribution Board Schedule': case 'Single-Line Diagram': case 'Cable Sizing': case 'Earthing and Bonding': case 'Lightning Protection': case 'Generator / Transformer Sizing': case 'Duct Sizing': case 'Equipment Selection': case 'Pipe Sizing': case 'Sewerage / Wastewater': result='BLOCKED · calculation / diagram engine not implemented; enter design basis and use an approved discipline tool for verification';break;
      default: result='UNSUPPORTED CALCULATION · BLOCKED';
    }
    return result;
  }
  function computeRecord(workspace,row) {
    const r=Object.assign({},row);
    if(workspace==='qs') {r.totalRate=num(r.materialRate)+num(r.labourRate)+num(r.equipmentRate);r.amount=num(r.quantity)*r.totalRate;}
    if(workspace==='hse') {r.riskScore=clamp(Math.round(num(r.likelihood)*num(r.severity)),1,25);r.riskBand=r.riskScore>=15?'HIGH':r.riskScore>=8?'MEDIUM':'LOW';if(r.recordType==='STOP WORK')r.status='STOP WORK ACTIVE';}
    if(workspace==='mep') {r.computedResult=computeMep(r);r.status=String(r.computedResult).startsWith('BLOCKED')?'BLOCKED':(String(r.computedResult).startsWith('PARTIAL')||String(r.computedResult).startsWith('INPUT REGISTER ONLY'))?'PARTIAL':'PROVISIONAL';}
    return r;
  }
  function addRecord(workspace,row) {
    const p=requireProject(); const item=computeRecord(workspace,Object.assign({id:uid(workspace.toUpperCase()),createdAt:isoNow(),createdBy:state.role,status:row.status||'Draft',revision:1},row));
    p.records[workspace].unshift(item);persist();audit('RECORD_CREATED',workspace+' · '+(item.code||item.reference||item.description||item.activity||item.recordType||item.id),p.id);
    if(workspace==='pm')task('SCHEDULE_RECALCULATION','WBS/CPM summary recalculated from entered activities',p.id);
    if(workspace==='qs')task('COST_IMPACT_RECALCULATION','BOQ/rate arithmetic refreshed from entered quantities and rates',p.id);
    if(workspace==='proc')task('PROCUREMENT_STATUS_SYNC','Local material movement / RFQ / PO record indexed',p.id);
    if(workspace==='site')task('SITE_PROGRESS_SYNC','Site report added to project progress register',p.id);
    if(workspace==='qa')task('QUALITY_REVIEW_REMINDER','Inspection / NCR / CAPA workflow reminder queued locally',p.id);
    if(workspace==='hse')task('HSE_RISK_ESCALATION',item.riskBand==='HIGH'?'High risk record flagged for competent review':'Risk register updated',p.id);
    renderAll();return item;
  }
  function canApprove() { return APPROVER_ROLES.has(state.role); }
  function mutateRecord(workspace,id,action) {
    const p=requireProject(),list=p.records[workspace]||[],r=list.find(x=>x.id===id);if(!r)return;
    if(action==='submit'){r.status='SUBMITTED FOR REVIEW';r.submittedAt=isoNow();audit('RECORD_SUBMITTED',workspace+' · '+id,p.id);state.approvals.unshift({id:uid('APR'),projectId:p.id,workspace,recordId:id,status:'PENDING',at:isoNow()});task('APPROVAL_ROUTING',workspace+' record sent to local approval queue',p.id);}
    else if(action==='approve'||action==='reject'){
      if(!canApprove()) {notice('Current local role cannot approve/reject. Select an authorized review role or request administrator configuration.','warn');return;}
      r.status=action==='approve'?'APPROVED':'REJECTED';r.reviewedAt=isoNow();r.reviewedBy=state.role;
      const pending=state.approvals.find(x=>x.projectId===p.id&&x.workspace===workspace&&x.recordId===id&&x.status==='PENDING');
      if(pending){pending.status=r.status;pending.reviewedAt=r.reviewedAt;pending.reviewedBy=state.role;}else state.approvals.unshift({id:uid('APR'),projectId:p.id,workspace,recordId:id,status:r.status,at:isoNow(),reviewedBy:state.role});
      audit(action==='approve'?'RECORD_APPROVED':'RECORD_REJECTED',workspace+' · '+id,p.id);
    } else if(action==='delete') {if(!root.confirm('Remove this local record? The action will be written to the audit log.'))return;const i=list.indexOf(r);if(i>=0)list.splice(i,1);audit('RECORD_REMOVED',workspace+' · '+id,p.id);}
    persist();renderAll();
  }
  function fileExt(name){return safe(name).split('.').pop().toLowerCase();}
  async function fingerprint(file) {
    try {if(root.crypto?.subtle){const d=await root.crypto.subtle.digest('SHA-256',await file.arrayBuffer());return 'SHA-256:'+Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,'0')).join('');}}
    catch(_){}
    return 'UNVERIFIED-HASH · '+file.size+' bytes · '+file.lastModified;
  }
  async function analyseUpload(file,mode) {
    const ext=fileExt(file.name),info={type:'Document',parser:'Metadata only',extractionStatus:'FILE INDEXED',entityCount:null,notes:[]};
    if(ext==='dxf'){
      const api=root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V122||root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V120||root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V119;
      info.type='CAD / DXF';info.parser='TERRAVEX DXF geometry parser';
      if(api&&typeof api.parseFileContent==='function'){
        try{
          const bytes=await file.arrayBuffer(),raw=api.parseFileContent(file.name,bytes,{}),ents=Array.isArray(raw?.entities)?raw.entities:[],typeCounts={};
          let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity,pointCount=0;
          ents.forEach(e=>{typeCounts[e.type]=(typeCounts[e.type]||0)+1;for(const pt of (e.points||[])){const x=Number(pt?.[0]),y=Number(pt?.[1]),z=Number(pt?.[2]??0);if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))continue;pointCount++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;}});
          const bounds=pointCount?{minX,maxX,minY,maxY,minZ,maxZ,pointCount}:null;
          info.entityCount=ents.length;info.layers=Array.isArray(raw?.layers)?raw.layers.length:null;info.layerNames=Array.isArray(raw?.layers)?raw.layers.slice(0,80):[];info.units=raw?.unitAuto||'UNKNOWN · NATIVE DRAWING UNITS';info.unitStatus=raw?.unitAuto?'UNIT METADATA FOUND':'UNIT CONFIRMATION REQUIRED';info.has3D=!!raw?.meshModel;info.geometryTypes=typeCounts;info.unsupported=raw?.unsupported||{};info.warnings=Array.isArray(raw?.warnings)?raw.warnings:[];info.bounds=bounds;info.coordinateSystem=raw?.coordinateSystem||'LOCAL DXF MODEL COORDINATES';
          const unsupportedCount=Object.entries(info.unsupported).filter(([k])=>!/_SKIPPED$/.test(k)).reduce((n,[,v])=>n+Number(v||0),0);
          info.extractionStatus=ents.length?(unsupportedCount?'PARTIAL GEOMETRY EXTRACTED · ENGINEER REVIEW REQUIRED':(info.has3D?'3D GEOMETRY EXTRACTED · ENGINEER REVIEW REQUIRED':'2D GEOMETRY EXTRACTED · ENGINEER REVIEW REQUIRED')):'PARSER RETURNED NO ENTITY INVENTORY';
          info.notes.push(info.unitStatus+'. Do not treat native drawing units as metres.');
          if(!info.has3D)info.notes.push('No reliable 3D geometry was detected; verify whether the source is a true 3D model or 2D plan.');
          if(unsupportedCount)info.notes.push('Unsupported entity records: '+Object.entries(info.unsupported).filter(([k])=>!/_SKIPPED$/.test(k)).map(([k,v])=>k+' '+v).join(', '));
          info.notes.push('Geometry extraction is not structural validation, BIM clash clearance, construction approval or survey set-out certification.');
        } catch(e){info.extractionStatus='PARSER BLOCKED';info.notes.push(String(e.message||e));}
      }else{info.extractionStatus='PARSER NOT LOADED';info.notes.push('The DXF parser module was not loaded. Refresh after the v122 upgrade and check browser console/network errors.');}
    } else if(ext==='ifc'){
      try{const text=await file.text();const counts={};for(const m of text.matchAll(/\b(IFC[A-Z0-9_]+)\s*\(/g)){counts[m[1]]=(counts[m[1]]||0)+1;}info.type='BIM / IFC';info.parser='IFC text entity inventory';info.entityCount=Object.values(counts).reduce((a,b)=>a+b,0);info.ifcProject=counts.IFCPROJECT||0;info.ifcStorey=counts.IFCBUILDINGSTOREY||0;info.ifcSpaces=counts.IFCSPACE||0;info.extractionStatus=info.entityCount?'PARTIAL IFC ENTITY INVENTORY':'NO IFC ENTITIES FOUND';info.notes.push('This is a text-entity inventory only. Full IFC schema validation, geometry tessellation and clash detection are not performed.');}catch(e){info.extractionStatus='IFC READ FAILED';info.notes.push(String(e.message||e));}
    } else if(ext==='csv'){
      try{const text=await file.text(),lines=text.split(/\r?\n/).filter(Boolean);info.type='Tabular data / CSV';info.parser='CSV header and row counter';info.rowCount=Math.max(0,lines.length-1);info.columns=(lines[0]||'').split(',').length;info.extractionStatus='CSV STRUCTURE READ';info.notes.push('CSV cell semantics are not inferred without an explicit mapping.');}catch(e){info.extractionStatus='CSV READ FAILED';info.notes.push(String(e.message||e));}
    } else if(ext==='pdf'){info.type='PDF drawing / document';info.parser='File signature / metadata';info.extractionStatus='METADATA ONLY';info.notes.push('PDF text/dimension extraction is not enabled in this static deployment.');}
    else if(ext==='dwg'){info.type='AutoCAD DWG';info.parser='File registry';info.extractionStatus='CONVERSION REQUIRED';info.notes.push('Use an approved CAD export to DXF or IFC; a DWG parser/ODA connector is not installed.');}
    else if(ext==='rvt'){info.type='Autodesk Revit';info.parser='File registry';info.extractionStatus='CONNECTOR / IFC EXPORT REQUIRED';info.notes.push('RVT binary model extraction is not installed; export a permitted IFC/DWG/PDF package.');}
    else if(ext==='xlsx'){info.type='Spreadsheet';info.parser='File registry';info.extractionStatus='METADATA ONLY';info.notes.push('XLSX workbook parsing is not installed; export a mapped CSV for structured ingestion.');}
    else if(ext==='png'||ext==='jpg'||ext==='jpeg'){info.type='Image / drawing sheet / site photo';info.parser='Image metadata';info.extractionStatus='METADATA ONLY';try{const bmp=await root.createImageBitmap(file);info.width=bmp.width;info.height=bmp.height;bmp.close?.();}catch(_){}info.notes.push('No OCR, scale calibration or photogrammetry is performed.');}
    else if(ext==='zip'){info.type='Design package archive';info.parser='Archive signature / metadata';info.extractionStatus='ARCHIVE STORED · NOT EXPANDED';info.notes.push('Archive contents are not unpacked or independently scanned in this static browser module.');}
    return info;
  }
  function makeUploadWorkflow(mode,extraction,storageStatus,hash){
    const manual=mode==='manual',dxf=(extraction?.type||'').includes('DXF'),geometryRead=/GEOMETRY EXTRACTED/.test(extraction?.extractionStatus||''),blocked=/BLOCKED|NOT LOADED|NO ENTITY/.test(extraction?.extractionStatus||'');
    const steps=[
      {id:'source',title:'Source file & fingerprint',status:storageStatus==='STORED'?'COMPLETED':'FAILED',evidence:hash||'Fingerprint unavailable'},
      {id:'classify',title:'Format / discipline classification',status:'COMPLETED',evidence:extraction?.type||'Document'},
      {id:'extract',title:'Supported data extraction',status:manual?'SKIPPED BY MANUAL MODE':(geometryRead?'COMPLETED · PARTIAL SCOPE':(blocked?'BLOCKED':'METADATA ONLY')),evidence:extraction?.extractionStatus||'Not run'},
      {id:'correct',title:'Engineer correction & source reconciliation',status:'WAITING FOR ENGINEER',evidence:dxf&&!extraction?.unitAuto?'Confirm drawing units, layers, local origin and CRS':'Confirm all extracted inputs against approved source'},
      {id:'validate',title:'Independent validation',status:'BLOCKED · INPUT REVIEW REQUIRED',evidence:'No automatic PASS granted'},
      {id:'approve',title:'Professional review / approval',status:'BLOCKED · AUTHORIZED REVIEW REQUIRED',evidence:'Not an electronic seal or statutory approval'}
    ];
    return {version:'122.0.0',mode,createdAt:isoNow(),overallStatus:storageStatus!=='STORED'?'UPLOAD STORAGE FAILED':(manual?'MANUAL INPUT REQUIRED':(blocked?'EXTRACTION BLOCKED · REVIEW SOURCE':(geometryRead?'ENGINEER CORRECTION REQUIRED':'METADATA / EXTRACTION LIMITATION'))),steps,acceptance:'NOT APPROVED',reviewChecklist:{fileAndRevisionConfirmed:false,unitsConfirmed:false,layerMappingReviewed:false,coordinateOriginAndCrsConfirmed:false,disciplineInputsReconciled:false,independentValidationComplete:false,professionalApprovalComplete:false}};
  }
  function classifyFile(file) {const ext=fileExt(file.name);return {ext,allowed:ALLOWED_EXT.has(ext)};}
  async function uploadFiles(files,meta) {
    const list=Array.from(files||[]);if(!list.length)throw new Error('No files reached the upload queue. Choose a file or drop it into the upload zone again.');
    let p=activeProject();
    if(!p){
      const firstName=safe(list[0]?.name,'Design Package').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();
      const suggested=('Design Intake · '+(firstName||'New Project')).slice(0,90);
      const projectName=root.prompt('No active project is selected. Create a project for this design upload. Edit the project name if required:',suggested);
      if(projectName===null||!safe(projectName))throw new Error('Upload cancelled: create or select a project before storing design files.');
      p=createProject({name:safe(projectName),scope:'Created from Design Intake upload. Complete client, contract, location, scope and programme details before any approval.'});
    }
    const mode=safe(meta.mode,'hybrid'),alt=safe(meta.alternative,'Design A'),revision=safe(meta.revision,'Rev 0'),discipline=safe(meta.discipline,'General');
    const result={saved:[],storageFailed:[],rejected:[],parseBlocked:[]};
    for(const file of list){
      const c=classifyFile(file);
      if(!c.allowed){result.rejected.push({name:file.name,reason:'Unsupported extension'});audit('UPLOAD_REJECTED','Unsupported extension: '+file.name,p.id);continue;}
      if(!file.size||file.size>MAX_FILE_BYTES){result.rejected.push({name:file.name,reason:!file.size?'Empty file':'File exceeds 50 MB'});audit('UPLOAD_REJECTED',file.name+' · '+(!file.size?'empty':'exceeds 50 MB'),p.id);continue;}
      const id=uid('DOC'),hash=await fingerprint(file);let extraction;
      if(mode==='manual')extraction={type:'Manual engineering input',parser:'Manual mode',extractionStatus:'MANUAL DATA ENTRY REQUIRED',notes:['Automatic extraction skipped by user-selected manual mode.']};
      else extraction=await analyseUpload(file,mode);
      let storageStatus='STORED',storageError='';
      try{await putBlob(id,file,p.id);}catch(e){storageStatus='BINARY STORAGE FAILED';storageError=String(e.message||e);result.storageFailed.push({name:file.name,reason:storageError});}
      const doc={id,name:file.name,extension:c.ext,size:file.size,mime:file.type||'',hash,projectId:p.id,alternative:alt,revision,discipline,mode,uploadedAt:isoNow(),uploadedBy:state.role,extraction,sourceImmutable:true,storageStatus,storageError,reviewStatus:mode==='hybrid'?'ENGINEERING DATA REVIEW REQUIRED':(mode==='auto'?'AUTOMATIC SCREENING · NOT APPROVED':'MANUAL REVIEW REQUIRED'),workflow:makeUploadWorkflow(mode,extraction,storageStatus,hash),manualCorrectionRefs:[]};
      if(/PARSER BLOCKED|PARSER NOT LOADED|NO ENTITY INVENTORY|DXF was opened/.test(extraction?.extractionStatus||''))result.parseBlocked.push(file.name);
      p.documents.unshift(doc);
      if(!persist()){
        p.documents=p.documents.filter(x=>x.id!==id);await deleteBlob(id);
        result.storageFailed.push({name:file.name,reason:'Project metadata could not be persisted in localStorage.'});
        continue;
      }
      result.saved.push({id,name:file.name,extension:c.ext,storageStatus,extraction});
      const steps=doc.workflow.steps.map(x=>x.id+':'+x.status).join(' | ');
      audit('DOCUMENT_VERSION_ADDED',file.name+' · '+alt+' · '+revision+' · '+hash+' · '+storageStatus,p.id);
      if(mode==='hybrid'){
        // These are pending review events, not fictitious completed recalculations.
        state.jobs.unshift({id:uid('JOB'),name:'HYBRID_ENGINEERING_REVIEW',detail:file.name+' · '+steps,projectId:p.id,status:'PENDING_REVIEW',createdAt:isoNow(),updatedAt:isoNow(),result:'Local workflow state only. Quantity/cost/procurement calculations have not been run from this source.'});
        state.jobs=state.jobs.slice(0,100);persist();
      }
    }
    renderAll();return result;
  }
  function downloadBlob(name,blob){const url=root.URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=name;root.document.body.appendChild(a);a.click();a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),5000);}
  function exportProject() {
    const p=requireProject();const payload={exportedAt:isoNow(),exportType:'TERRAVEX local project metadata backup',containsBinaryFiles:false,project:jsonClone(p),audit:state.audit.filter(x=>x.projectId===p.id),jobs:state.jobs.filter(x=>x.projectId===p.id),limitations:['Binary uploaded documents are stored separately in this browser IndexedDB and are not included in this JSON backup.','This is not a server-side backup or encrypted archive.']};
    downloadBlob(p.id+'-TERRAVEX-project-metadata.json',new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));audit('PROJECT_METADATA_EXPORTED','JSON metadata backup (binary files excluded)',p.id);
  }
  function exportWorkspaceCsv(workspace) {
    const p=requireProject(),rows=p.records[workspace]||[];const keys=Array.from(new Set(rows.flatMap(r=>Object.keys(r))));const csv=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\r\n');downloadBlob(p.id+'-'+workspace+'-records.csv',new Blob([csv],{type:'text/csv;charset=utf-8'}));audit('WORKSPACE_CSV_EXPORTED',workspace,p.id);
  }
  function projectContextHtml() {
    const p=activeProject(),opts=state.projects.map(x=>'<option value="'+esc(x.id)+'" '+(p&&p.id===x.id?'selected':'')+'>'+esc(x.id+' · '+x.name)+'</option>').join('');
    return '<div class="tvx-apex-context"><div><span class="tvx-apex-kicker">SHARED PROJECT CONTEXT</span><strong>'+(p?esc(p.name):'No project selected')+'</strong><small>'+(p?esc(p.id)+' · '+esc(p.client||'Client not entered'):'Register a project in Workspace 01')+'</small></div><div class="tvx-apex-context-actions"><select data-apex-project-select aria-label="Select shared project"><option value="">Select project…</option>'+opts+'</select><select data-apex-role-select aria-label="Local workspace role">'+ROLE_OPTIONS.map(([v,l])=>'<option value="'+v+'" '+(state.role===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select><span class="tvx-apex-local">LOCAL BROWSER STORE · '+(root.navigator.onLine?'ONLINE, NO SERVER SYNC':'OFFLINE / LOCAL QUEUE')+'</span></div></div>';
  }
  function fieldHtml(field,scope='form') {
    const type=field.type||'text',id='apex-'+scope+'-'+field.key,attrs=(field.required?' required':'')+(field.min!=null?' min="'+field.min+'"':'')+(field.max!=null?' max="'+field.max+'"':'')+(field.step!=null?' step="'+field.step+'"':'');
    let input='';
    if(type==='select')input='<select name="'+field.key+'" id="'+id+'"'+attrs+'>'+field.options.map(o=>'<option value="'+esc(o)+'" '+(String(o)===String(field.value)?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select>';
    else if(type==='textarea')input='<textarea name="'+field.key+'" id="'+id+'" rows="3"'+attrs+' placeholder="Enter sourced information; note assumptions and revisions."></textarea>';
    else input='<input type="'+type+'" name="'+field.key+'" id="'+id+'"'+attrs+(field.value!=null?' value="'+esc(field.value)+'"':'')+'>';
    return '<label class="tvx-apex-field"><span>'+esc(field.label)+(field.required?' *':'')+'</span>'+input+'</label>';
  }
  function metricCard(label,value,note=''){return '<div class="tvx-apex-metric"><small>'+esc(label)+'</small><b>'+esc(value)+'</b><span>'+esc(note)+'</span></div>';}
  function recordValue(r,key){const v=r[key];if(key==='status')return '<span class="tvx-apex-status">'+esc(v||'Draft')+'</span>';if(key==='amount'||key==='totalRate')return fmt(v);if(key==='riskScore')return esc((v??'—')+' '+(r.riskBand||''));return esc(v??'—');}
  function renderRecordTable(ws,p) {
    const cfg=WORKSPACES.find(w=>w.id===ws),rows=p?.records?.[ws]||[];if(!cfg)return '';
    const headings=cfg.columns.map(k=>'<th>'+esc(k.replace(/[A-Z]/g,m=>' '+m).replace(/^./,m=>m.toUpperCase()))+'</th>').join('');
    const body=rows.slice(0,100).map(r=>'<tr>'+cfg.columns.map(k=>'<td>'+recordValue(r,k)+'</td>').join('')+'<td class="tvx-apex-row-actions">'+(r.status==='APPROVED'?'':(r.status==='SUBMITTED FOR REVIEW'?'<button type="button" data-apex-action="approve" data-ws="'+ws+'" data-id="'+esc(r.id)+'" '+(!canApprove()?'disabled':'')+'>Approve</button><button type="button" data-apex-action="reject" data-ws="'+ws+'" data-id="'+esc(r.id)+'" '+(!canApprove()?'disabled':'')+'>Reject</button>':'<button type="button" data-apex-action="submit" data-ws="'+ws+'" data-id="'+esc(r.id)+'">Submit</button>'))+'<button type="button" class="tvx-apex-danger" data-apex-action="delete" data-ws="'+ws+'" data-id="'+esc(r.id)+'">Remove</button></td></tr>').join('');
    return '<div class="tvx-apex-table-wrap"><table class="tvx-apex-table"><thead><tr>'+headings+'<th>Actions</th></tr></thead><tbody>'+(body||'<tr><td colspan="'+(cfg.columns.length+1)+'" class="tvx-apex-empty">No records yet for this project and workspace.</td></tr>')+'</tbody></table></div>';
  }
  function calculateCPM(tasks) {
    const byCode=new Map(tasks.map(t=>[safe(t.code),t])),memo=new Map(),visiting=new Set(),cycle=[];
    function longest(t){if(memo.has(t.id))return memo.get(t.id);if(visiting.has(t.id)){cycle.push(t.code);return {start:0,finish:num(t.durationDays)};}visiting.add(t.id);let start=0;const pred=byCode.get(safe(t.predecessor));if(pred&&pred!==t)start=longest(pred).finish;visiting.delete(t.id);const out={start,finish:start+Math.max(0,num(t.durationDays))};memo.set(t.id,out);return out;}
    let end=0,critical=null;for(const t of tasks){const span=longest(t);if(span.finish>end){end=span.finish;critical=t.id;}}
    let current=tasks.find(t=>t.id===critical),path=[],guard=0;while(current&&guard++<tasks.length){path.unshift(current.id);current=byCode.get(safe(current.predecessor));}
    return {duration:end,path,cycle,spans:Object.fromEntries(tasks.map(t=>[t.id,memo.get(t.id)||{start:0,finish:num(t.durationDays)}]))};
  }
  function renderGantt(p) {
    const tasks=p?.records?.pm||[];if(!tasks.length)return '<div class="tvx-apex-empty">Add WBS tasks to render the indicative schedule.</div>';
    const cpm=calculateCPM(tasks),max=Math.max(1,cpm.duration);return '<div class="tvx-apex-gantt">'+tasks.map(t=>{const s=cpm.path.includes(t.id)?'critical':'',span=cpm.spans[t.id]||{start:0,finish:num(t.durationDays)},d=Math.max(0,span.finish-span.start),start=span.start;return '<div class="tvx-apex-gantt-row"><span>'+esc(t.code)+' · '+esc(t.activity)+'</span><div class="tvx-apex-gantt-track"><i class="'+s+'" style="left:'+(start/max*100)+'%;width:'+Math.max(1,d/max*100)+'%"></i></div><b>'+fmt(t.actualProgress)+'%</b></div>';}).join('')+'</div><div class="tvx-apex-note">Indicative dependency chain only. The current model supports one predecessor field per activity and calendar-day durations; it is not a contract baseline or full resource-loaded schedule. '+(cpm.cycle.length?'Dependency cycle detected: '+esc(cpm.cycle.join(', ')):'')+'</div>';
  }
  function workspaceMetrics(ws,p) {
    const r=p?.records?.[ws]||[];
    if(ws==='pm'){const tasks=r,ev=tasks.reduce((s,x)=>s+num(x.budget)*num(x.actualProgress)/100,0),pv=tasks.reduce((s,x)=>s+num(x.budget)*num(x.plannedProgress)/100,0),ac=tasks.reduce((s,x)=>s+num(x.actualCost),0),avg=tasks.length?tasks.reduce((s,x)=>s+num(x.actualProgress),0)/tasks.length:0;return [metricCard('WBS / milestone records',tasks.length),metricCard('Actual average progress',fmt(avg)+'%'),metricCard('SPI (EV / PV)',pv?fmt(ev/pv):'—','Only entered budgets/progress'),metricCard('CPI (EV / AC)',ac?fmt(ev/ac):'—','Indicative earned value')];}
    if(ws==='qs'){const val=r.reduce((s,x)=>s+num(x.amount),0);return [metricCard('Commercial lines',r.length),metricCard('Preliminary line value',fmt(val),'Entered quantity × entered rates'),metricCard('Variations',r.filter(x=>x.recordType==='Variation Order').length),metricCard('5D element references',r.filter(x=>safe(x.elementRef)).length,'Manual mapping only')];}
    if(ws==='proc'){const received=r.filter(x=>x.transactionType==='GRN').length,open=r.filter(x=>['Material Request','RFQ','Purchase Order'].includes(x.transactionType)&&!['Received','Closed'].includes(x.status)).length;const stock={};r.forEach(x=>{const k=safe(x.material)+' · '+safe(x.unit);stock[k]=stock[k]||{balance:0,reorder:0};stock[k].balance+=(x.transactionType==='GRN'||x.transactionType==='Material Return'?num(x.quantity):x.transactionType==='Stock Issue'?-num(x.quantity):0);stock[k].reorder=Math.max(stock[k].reorder,num(x.reorderLevel));});const alerts=Object.values(stock).filter(x=>x.reorder>0&&x.balance<=x.reorder).length;return [metricCard('Transactions',r.length),metricCard('Open requests / orders',open),metricCard('GRN records',received),metricCard('Low-stock alerts',alerts,'Entered movement quantities and reorder thresholds only')];}
    if(ws==='site'){const progress=r.length?r.reduce((s,x)=>s+num(x.progress),0)/r.length:0;return [metricCard('Daily / activity reports',r.length),metricCard('Average reported progress',fmt(progress)+'%','Self-reported / sourced entries'),metricCard('Workforce reported',r.reduce((s,x)=>s+num(x.workforce),0)),metricCard('Delay hours reported',fmt(r.reduce((s,x)=>s+num(x.delayHours),0)))];}
    if(ws==='qa'){return [metricCard('Quality records',r.length),metricCard('Open / submitted',r.filter(x=>!['APPROVED','Closed','Rejected'].includes(x.status)).length),metricCard('Failed results',r.filter(x=>x.result==='Fail').length),metricCard('Passed results',r.filter(x=>x.result==='Pass').length,'No automatic acceptance decision')];}
    if(ws==='hse'){return [metricCard('HSE records',r.length),metricCard('High risk (15–25)',r.filter(x=>num(x.riskScore)>=15).length),metricCard('Incidents / near misses',r.filter(x=>['Incident','Near Miss'].includes(x.recordType)).length),metricCard('Stop-work records',r.filter(x=>x.recordType==='STOP WORK').length)];}
    if(ws==='mep'){return [metricCard('Analysis records',r.length),metricCard('Provisional',r.filter(x=>x.status==='PROVISIONAL').length),metricCard('Blocked inputs',r.filter(x=>String(x.computedResult||'').includes('BLOCKED')).length),metricCard('Discipline types',new Set(r.map(x=>x.discipline)).size)];}
    if(ws==='bim'){return [metricCard('Coordination issues',r.length),metricCard('Open issues',r.filter(x=>!['Resolved','Closed'].includes(x.status)).length),metricCard('Critical priority',r.filter(x=>x.severity==='Critical').length),metricCard('RFI records',r.filter(x=>x.recordType==='RFI').length)];}
    if(ws==='handover'){return [metricCard('Asset / FM records',r.length),metricCard('Warranty items',r.filter(x=>x.recordType==='Warranty').length),metricCard('Due / overdue',r.filter(x=>['Due','Overdue'].includes(x.status)).length),metricCard('Commissioning',r.filter(x=>x.recordType==='Commissioning').length)];}
    return [];
  }
  function jobsHtml(projectId) {
    const rows=state.jobs.filter(j=>!projectId||j.projectId===projectId).slice(0,8);
    return '<div class="tvx-apex-job-list">'+(rows.map(j=>'<div><span class="tvx-apex-job-dot '+j.status.toLowerCase()+'"></span><b>'+esc(j.name.replace(/_/g,' '))+'</b><small>'+esc(j.detail)+'</small><em>'+esc(j.status)+'</em></div>').join('')||'<p class="tvx-apex-empty">No workflow events recorded.</p>')+'</div>';
  }
  function renderWorkspace(ws) {
    const cfg=WORKSPACES.find(x=>x.id===ws),host=$('tvxApexRoot-'+ws);if(!cfg||!host)return;const p=activeProject();
    const form='<form class="tvx-apex-card" data-apex-form="'+ws+'"><div class="tvx-apex-card-head"><div><h3>'+esc(cfg.button)+'</h3><p>All inputs are saved to the selected project record. Record source references and units before professional review.</p></div><span class="tvx-apex-label">LOCAL RECORD</span></div><div class="tvx-apex-form-grid">'+cfg.fields.map(f=>fieldHtml(f,ws)).join('')+'</div><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">'+esc(cfg.button)+'</button><button class="btn" type="button" data-apex-export="'+ws+'">Export CSV</button></div></form>';
    const metrics=workspaceMetrics(ws,p).join('');
    let extra='';
    if(ws==='pm')extra='<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>4D CONSTRUCTION SEQUENCE PREVIEW</h3><p>Time-based activity ordering generated from WBS durations and entered predecessors.</p></div><span class="tvx-apex-label">WBS-LINKED · PARTIAL</span></div>'+renderGantt(p)+'</div><div class="tvx-apex-card"><h3>EXISTING ENGINEERING SYSTEMS</h3><p class="tvx-apex-note">Open existing workbenches without replacing their solvers or geometry engines.</p><div class="tvx-apex-shortcuts"><button data-apex-goto="engineering">Engineering Studio</button><button data-apex-goto="engworkspace">Engineering Project Workspace</button><button data-apex-goto="aecworkbench">AI Engineering Workbench</button><button data-apex-goto="tabges">TABGES Building Engine</button><button data-apex-goto="siteplot">Site Plotting Studio</button></div></div>';
    if(ws==='qs')extra='<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>5D BIM COST MAPPING</h3><p>Cost lines with a manually entered BIM element/location reference are listed in the commercial record table.</p></div><span class="tvx-apex-label">MANUAL ELEMENT MAP</span></div><p class="tvx-apex-note">Automatic geometry takeoff, measurement rules, rate-library sourcing, tax/contract clauses and tender certification are not enabled. Verify quantity and rate build-ups independently.</p></div>';
    if(ws==='site')extra='<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>DIGITAL TWIN / SENSOR OBSERVATIONS</h3><p>Use the Evidence provenance field to distinguish measured, imported, supervisor-reported, simulated and forecast data.</p></div><span class="tvx-apex-label">PROVENANCE REQUIRED</span></div><p class="tvx-apex-note">Sensor connectors, calibrated structural-health monitoring and automatic site progress verification are not connected. Uploaded photos are evidence records, not photogrammetric measurements.</p><label class="tvx-apex-field"><span>Drone / site photo evidence</span><input type="file" accept="image/png,image/jpeg" multiple data-apex-site-photos></label><div id="tvxApexSitePhotoStatus" class="tvx-apex-note">Photo files are stored locally in this browser if IndexedDB is available.</div></div>';
    if(ws==='mep')extra='<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>SUSTAINABILITY & ENERGY PERFORMANCE INPUTS</h3><p>Enter measured or declared values and the applicable emission factor. No factor is assumed by default.</p></div><span class="tvx-apex-label">USER-ENTERED FACTORS</span></div><form data-apex-sustainability class="tvx-apex-form-grid"><label class="tvx-apex-field"><span>Annual electricity (kWh)</span><input type="number" name="kwh" min="0" step=".01" required></label><label class="tvx-apex-field"><span>Grid emission factor (kgCO₂e/kWh)</span><input type="number" name="factor" min="0" step=".0001" required></label><label class="tvx-apex-field"><span>Annual water use (m³)</span><input type="number" name="water" min="0" step=".01"></label><label class="tvx-apex-field"><span>Waste generated (kg)</span><input type="number" name="waste" min="0" step=".01"></label><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">Save sustainability scenario</button></div></form><div class="tvx-apex-note">Operational electricity emissions = user-entered kWh × user-entered emission factor. Embodied-carbon factors and green-building certification checks are not supplied.</div><div id="tvxApexSustainabilityResult"></div></div>';
    if(ws==='bim')extra='<div class="tvx-apex-card"><h3>BIM PROCESSING BOUNDARY</h3><p class="tvx-apex-note">IFC upload can create a partial text-entity inventory in the Design Intake Hub. Full IFC geometry federation, BCF zip exchange, automatic hard/soft clash detection, clearance checking and 2D/3D consistency verification are NOT IMPLEMENTED in this static patch. Use the issue register for engineer-identified coordination issues.</p><button class="btn" data-apex-goto="designhub">Open Design Intake Hub</button></div>';
    if(ws==='handover')extra='<div class="tvx-apex-card"><h3>HANDOVER READINESS</h3><p class="tvx-apex-note">Use the record types above to track as-built documents, O&M manuals, warranty evidence, commissioning and defects. Automatic DLP calculations, OEM portal synchronisation and CMMS integration are not connected.</p></div>';
    host.innerHTML=projectContextHtml()+'<div class="tvx-apex-stats">'+metrics+'</div><div class="tvx-apex-workspace-grid"><div>'+form+extra+'</div><aside class="tvx-apex-side"><div class="tvx-apex-card"><div class="tvx-apex-card-head"><h3>PROJECT WORKFLOW MONITOR</h3><span class="tvx-apex-label">LOCAL QUEUE</span></div>'+jobsHtml(p?.id)+'</div><div class="tvx-apex-card"><h3>REVIEW & ENGINEERING STATUS</h3><p class="tvx-apex-note">Records start as drafts or provisional entries. Submit them for review. Approval buttons are a local workflow demonstration, not an enforceable signature or server permission.</p><p class="tvx-apex-note">Critical output status: <b>PROVISIONAL / CONDITIONAL / BLOCKED</b> until the responsible professional confirms inputs, codes, assumptions and independent checks.</p></div></aside></div><div class="tvx-apex-card tvx-apex-record-card"><div class="tvx-apex-card-head"><div><h3>'+esc(cfg.title)+' · PROJECT REGISTER</h3><p>'+(p?esc(p.id):'Select or register a project')+'</p></div><span class="tvx-apex-label">'+(p?(p.records[ws]||[]).length:0)+' RECORDS</span></div>'+(p?renderRecordTable(ws,p):'<div class="tvx-apex-empty">No active project. Register one in Workspace 01.</div>')+'</div>';
  }

  function renderProjectPage() {
    const host=$('tvxApexRoot-pm');if(!host)return;const p=activeProject();
    host.innerHTML='<div class="tvx-apex-context"><div><span class="tvx-apex-kicker">PROJECT CONTROL REGISTER</span><strong>Project Management & Planning</strong><small>Register projects once; all nine workspaces share the selected Project ID.</small></div><div class="tvx-apex-context-actions"><select data-apex-project-select aria-label="Select shared project"><option value="">Select project…</option>'+state.projects.map(x=>'<option value="'+esc(x.id)+'" '+(p&&p.id===x.id?'selected':'')+'>'+esc(x.id+' · '+x.name)+'</option>').join('')+'</select><select data-apex-role-select>'+ROLE_OPTIONS.map(([v,l])=>'<option value="'+v+'" '+(state.role===v?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></div></div>';
  }
  function projectRegistrationHtml() {
    return '<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>PROJECT REGISTRATION</h3><p>One shared Project ID per project. Original design packages remain immutable versions.</p></div><span class="tvx-apex-label">CENTRAL PROJECT RECORD</span></div><form data-apex-create-project class="tvx-apex-form-grid"><label class="tvx-apex-field"><span>Project name *</span><input name="name" required></label><label class="tvx-apex-field"><span>Client / employer</span><input name="client"></label><label class="tvx-apex-field"><span>Contract / tender reference</span><input name="contract"></label><label class="tvx-apex-field"><span>Site location</span><input name="location"></label><label class="tvx-apex-field"><span>Project start</span><input name="startDate" type="date"></label><label class="tvx-apex-field"><span>Target completion</span><input name="endDate" type="date"></label><label class="tvx-apex-field"><span>Approved / target budget</span><input name="budget" type="number" min="0" step=".01" value="0"></label><label class="tvx-apex-field"><span>Currency</span><select name="currency"><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option></select></label><label class="tvx-apex-field tvx-apex-field-wide"><span>Scope / project brief</span><textarea name="scope" rows="3"></textarea></label><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">Register Project & Generate ID</button></div></form></div>';
  }

  function renderPmp() {
    const host=$('tvxApexRoot-pm');if(!host)return;const p=activeProject();
    host.innerHTML=projectContextHtml()+projectRegistrationHtml()+'<div class="tvx-apex-card tvx-apex-project-list"><div class="tvx-apex-card-head"><h3>REGISTERED PROJECTS</h3><span class="tvx-apex-label">'+state.projects.length+' PROJECTS</span></div>'+(state.projects.map(x=>'<div class="tvx-apex-project-row"><div><b>'+esc(x.name)+'</b><small>'+esc(x.id)+' · '+esc(x.client||'Client not entered')+' · '+esc(x.location||'Location not entered')+'</small></div><div><button class="btn '+(p?.id===x.id?'primary':'')+'" data-apex-select-project="'+esc(x.id)+'">'+(p?.id===x.id?'ACTIVE':'Select')+'</button><button class="btn" data-apex-export-project="'+esc(x.id)+'">Export</button></div></div>').join('')||'<div class="tvx-apex-empty">No projects registered yet.</div>')+'</div>'+(p?renderPmpDetail(p):'');
  }
  function renderPmpDetail(p) {
    const cfg=WORKSPACES.find(w=>w.id==='pm');const tasks=p.records.pm||[];const metrics=workspaceMetrics('pm',p).join('');
    return '<div class="tvx-apex-stats">'+metrics+'</div><div class="tvx-apex-workspace-grid"><div><form class="tvx-apex-card" data-apex-form="pm"><div class="tvx-apex-card-head"><div><h3>WBS / MILESTONE ENTRY</h3><p>Dependencies use one predecessor WBS ID. Enter dates and durations from the approved programme.</p></div><span class="tvx-apex-label">INDICATIVE CPM</span></div><div class="tvx-apex-form-grid">'+cfg.fields.map(f=>fieldHtml(f,'pm')).join('')+'</div><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">Add WBS / milestone</button><button class="btn" type="button" data-apex-export="pm">Export CSV</button></div></form><div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>4D CONSTRUCTION SEQUENCE PREVIEW</h3><p>Time-based activity timeline from WBS and entered dependency chain.</p></div><span class="tvx-apex-label">NOT BIM-LINKED</span></div>'+renderGantt(p)+'</div></div><aside class="tvx-apex-side"><div class="tvx-apex-card"><h3>PROJECT CONTROL SUMMARY</h3><div class="tvx-apex-summary-line"><span>Project ID</span><b>'+esc(p.id)+'</b></div><div class="tvx-apex-summary-line"><span>Client</span><b>'+esc(p.client||'—')+'</b></div><div class="tvx-apex-summary-line"><span>Contract</span><b>'+esc(p.contract||'—')+'</b></div><div class="tvx-apex-summary-line"><span>Period</span><b>'+esc(p.startDate||'—')+' → '+esc(p.endDate||'—')+'</b></div><div class="tvx-apex-summary-line"><span>Target budget</span><b>'+esc(p.currency)+' '+fmt(p.budget)+'</b></div><p class="tvx-apex-note">SPI/CPI shown are indicative arithmetic over the values entered, not a certified EVM status report.</p></div><div class="tvx-apex-card"><h3>CONNECT EXISTING ENGINEERING WORKFLOWS</h3><div class="tvx-apex-shortcuts"><button data-apex-goto="engineering">Engineering Studio</button><button data-apex-goto="engworkspace">Engineering Project Workspace</button><button data-apex-goto="aecworkbench">AI Engineering Workbench</button><button data-apex-goto="tabges">TABGES</button><button data-apex-goto="designhub">Design Intake Hub</button></div></div></aside></div><div class="tvx-apex-card tvx-apex-record-card"><div class="tvx-apex-card-head"><h3>WBS REGISTER</h3><span class="tvx-apex-label">'+tasks.length+' ITEMS</span></div>'+renderRecordTable('pm',p)+'</div>';
  }

  function auditPanelHtml(projectId) {
    const entries=state.audit.filter(a=>!projectId||a.projectId===projectId).slice(0,12);
    const pending=state.approvals.filter(a=>a.projectId===projectId&&a.status==='PENDING').length;
    return '<div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>CENTRAL WORKFLOW & AUDIT MONITOR</h3><p>Local task queue, review routing and audit events for the selected project.</p></div><span class="tvx-apex-label">'+pending+' PENDING REVIEWS</span></div>'+jobsHtml(projectId)+'<div class="tvx-apex-audit-list">'+(entries.map(a=>'<div><b>'+esc(a.action.replace(/_/g,' '))+'</b><small>'+esc(a.detail)+' · '+esc(a.actor)+' · '+esc(new Date(a.at).toLocaleString())+'</small></div>').join('')||'<div class="tvx-apex-empty">No audit events yet.</div>')+'</div><p class="tvx-apex-note">This monitor records local browser actions only. It is not a tamper-proof enterprise audit system, server queue, email service, or real-time cross-user notification service.</p></div>';
  }
  function renderHub() {
    const host=$('tvxApexRoot-hub');if(!host)return;const p=activeProject(),docs=p?.documents||[];
    const docRows=docs.map(d=>'<div class="tvx-apex-doc-row"><div><b>'+esc(d.name)+'</b><small>'+esc(d.alternative)+' · '+esc(d.revision)+' · '+esc(d.discipline)+' · '+fmt(d.size/1024)+' KB</small><small>'+esc(d.storageStatus||'LEGACY STORAGE STATUS UNKNOWN')+' · '+esc(d.extraction?.extractionStatus||'FILE INDEXED')+' · '+esc(d.reviewStatus)+'</small>'+(d.extraction?.unitStatus?'<small>Units: '+esc(d.extraction.units)+' · '+esc(d.extraction.unitStatus)+' · Entities: '+esc(d.extraction.entityCount)+' · Layers: '+esc(d.extraction.layers)+'</small>':'')+(d.workflow?'<small class="tvx-apex-workflow-status">Pipeline: '+esc(d.workflow.overallStatus)+' · Acceptance: '+esc(d.workflow.acceptance)+'</small>':'')+(d.extraction?.notes?.length?'<small class="tvx-apex-doc-warning">'+esc(d.extraction.notes.slice(0,2).join(' · '))+'</small>':'')+'<small class="tvx-apex-hash">'+esc(d.hash)+'</small></div><div class="tvx-apex-doc-actions">'+(d.extension==='dxf'&&d.storageStatus==='STORED'?'<button data-apex-openplot="'+esc(d.id)+'">Run DXF plotting animation</button>':'')+'<button data-apex-review-doc="'+esc(d.id)+'">Record source review</button><button data-apex-delete-doc="'+esc(d.id)+'" class="tvx-apex-danger">Remove record</button></div></div>').join('');
    host.innerHTML=projectContextHtml()+'<div class="tvx-apex-hub-banner"><div><span class="tvx-apex-kicker">CENTRAL BUILDING DESIGN INTAKE & PROCESSING HUB</span><h3>One controlled source register for drawings, models, alternatives and revisions.</h3><p>Hybrid is the default: immutable source storage → supported extraction → engineer correction linked to the source revision → independent validation gate → authorized professional review. No unsupported data is inferred and no upload is treated as approval.</p></div><span class="tvx-apex-label">HYBRID · ENGINEER GATED</span></div><div class="tvx-apex-hub-grid"><div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>UPLOAD COMPLETE DESIGN PACKAGE</h3><p>Accepted for controlled intake: PDF, DWG, DXF, IFC, RVT, XLSX, CSV, PNG, JPG and ZIP. Extraction capability varies by format.</p></div><span class="tvx-apex-label">50 MB / FILE</span></div><form data-apex-upload-form><div class="tvx-apex-form-grid"><label class="tvx-apex-field"><span>Processing mode</span><select name="mode"><option value="hybrid" selected>Hybrid processing · recommended</option><option value="auto">Automatic screening</option><option value="manual">Manual engineering entry</option></select></label><label class="tvx-apex-field"><span>Design alternative</span><input name="alternative" value="Design A" required></label><label class="tvx-apex-field"><span>Revision number</span><input name="revision" value="Rev 0" required></label><label class="tvx-apex-field"><span>Engineering discipline</span><select name="discipline"><option>General</option><option>Architecture</option><option>Structure</option><option>Geotechnical</option><option>Electrical</option><option>Mechanical</option><option>Plumbing</option><option>Fire</option><option>Civil / Survey</option></select></label></div><label class="tvx-apex-upload-zone"><input type="file" name="files" multiple accept=".pdf,.dwg,.dxf,application/dxf,application/octet-stream,.ifc,.rvt,.xlsx,.csv,.png,.jpg,.jpeg,.zip"><span>＋ Drop design files here or browse</span><small>Selected files are validated and stored as immutable source revisions. DXF uses the geometry parser and can auto-open Site Plotting.</small></label><label class="tvx-apex-auto-plot"><input type="checkbox" name="autoPlot" checked> Automatically open Site Plotting when exactly one DXF is uploaded successfully</label><div id="tvxApexUploadStatus" class="tvx-apex-upload-status">Ready. Select one or more supported source files. Hybrid is the default processing mode.</div><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">Upload, classify & process</button><span class="tvx-apex-note">Local browser storage · files are not sent to a cloud server.</span></div></form><div class="tvx-apex-processing-modes"><article><b>A · Automatic</b><p>Classify the file and run only the parsers available for its format. Unsupported processing is explicitly flagged.</p></article><article><b>B · Manual</b><p>Index source documents but skip automatic extraction; enter engineering data in the manual input panel.</p></article><article><b>C · Hybrid</b><p>Run supported extraction, record units/layers/CRS and unsupported entities, link manual corrections to the source revision, then hold for independent validation and authorized review. No auto-PASS.</p></article></div></div><div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>ENGINEERING DATA REVIEW & MANUAL CORRECTION</h3><p>These values are user-entered project inputs. A drawing alone does not establish soil, load, code or site survey values.</p></div><span class="tvx-apex-label">SOURCE REQUIRED</span></div><form data-apex-engineering-inputs class="tvx-apex-form-grid"><label class="tvx-apex-field"><span>Building length (m)</span><input type="number" name="length" min="0" step=".001"></label><label class="tvx-apex-field"><span>Building width (m)</span><input type="number" name="width" min="0" step=".001"></label><label class="tvx-apex-field"><span>Number of floors</span><input type="number" name="floors" min="0" step="1"></label><label class="tvx-apex-field"><span>Typical floor height (m)</span><input type="number" name="floorHeight" min="0" step=".01"></label><label class="tvx-apex-field"><span>Concrete grade / material spec</span><input name="concreteGrade"></label><label class="tvx-apex-field"><span>Steel grade / material spec</span><input name="steelGrade"></label><label class="tvx-apex-field"><span>Soil bearing / geotechnical source</span><input name="soilParameter"></label><label class="tvx-apex-field"><span>Load basis / code edition</span><input name="loadCode"></label><label class="tvx-apex-field tvx-apex-field-wide"><span>Source document version (optional)</span><select name="sourceDocumentId"><option value="">Not linked</option>'+docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.alternative+' · '+d.revision+' · '+d.name)+'</option>').join('')+'</select></label><label class="tvx-apex-field tvx-apex-field-wide"><span>Manual corrections, assumptions and source references</span><textarea name="notes" rows="3"></textarea></label><div class="tvx-apex-form-actions"><button class="btn primary" type="submit">Save engineering data for review</button></div></form><div id="tvxApexEngineeringInputStatus" class="tvx-apex-note">No engineering input revision saved yet.</div></div></div><div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>DESIGN ALTERNATIVES & REVISION REGISTER</h3><p>Compare file identity, revision tags and available extraction indicators. Geometry/cost comparison is not certified by file name or hash.</p></div><span class="tvx-apex-label">IMMUTABLE SOURCE VERSIONS</span></div><div class="tvx-apex-compare-row"><label class="tvx-apex-field"><span>Alternative / revision A</span><select id="tvxApexCompareA">'+docs.map(d=>'<option value="'+esc(d.id)+'">'+esc(d.alternative+' · '+d.revision+' · '+d.name)+'</option>').join('')+'</select></label><label class="tvx-apex-field"><span>Alternative / revision B</span><select id="tvxApexCompareB">'+docs.map((d,i)=>'<option value="'+esc(d.id)+'" '+(i===1?'selected':'')+'>'+esc(d.alternative+' · '+d.revision+' · '+d.name)+'</option>').join('')+'</select></label><button class="btn" type="button" data-apex-compare>Compare file records</button></div><div id="tvxApexCompareResult" class="tvx-apex-note">Select two uploaded versions to compare.</div><div class="tvx-apex-doc-list">'+(docRows||'<div class="tvx-apex-empty">No source documents uploaded to this project.</div>')+'</div></div><div class="tvx-apex-card"><div class="tvx-apex-card-head"><div><h3>ADVANCED CONSTRUCTION INTELLIGENCE</h3><p>Five scopes are surfaced here and in their operational workspaces, with measured/simulated boundaries stated.</p></div><span class="tvx-apex-label">PARTIAL INTEGRATION</span></div><div class="tvx-apex-scope-grid"><article><b>4D Construction Simulation</b><p>WBS-linked time bars, progress and delay fields in Project Management. No direct BIM element-to-schedule link yet.</p></article><article><b>5D BIM Cost Integration</b><p>QS line costs and manually entered element references. No automated model takeoff or cost-code mapping.</p></article><article><b>Construction Digital Twin</b><p>Site Operations can register measured/imported/reported/simulated values. No live sensor gateway is configured.</p></article><article><b>Drone & Survey Intelligence</b><p>Image evidence intake and survey references. Orthomosaic generation and point-cloud comparison are not installed.</p></article><article><b>Sustainability & Energy</b><p>MEP workspace accepts user-entered energy/water/waste data and emission factors. It is not a certified LCA engine.</p></article></div></div>'+auditPanelHtml(p?.id)+'<div class="tvx-apex-hub-footer"><button class="btn" data-apex-export-project="'+(p?esc(p.id):'')+'" '+(!p?'disabled':'')+'>Export project metadata backup</button><button class="btn" data-apex-goto="bimcoord">Open BIM Coordination</button><button class="btn" data-apex-goto="pmp">Open Project Management</button></div>';
  }

  function renderAll() {
    if(!$('tvxApexRoot-pm'))return;
    renderPmp();
    for(const w of WORKSPACES.filter(x=>x.id!=='pm'))renderWorkspace(w.id);
    renderHub();renderJobs();renderAllContext();
  }
  function renderAllContext() {
    const pill=$('tvxApexGlobalProject'),active=activeProject();root.document.documentElement.dataset.tvxProjectId=active?.id||'';root.document.body.dataset.tvxProjectId=active?.id||'';if(pill){pill.textContent=active?active.id:'PROJECT: NOT SET';pill.title=active?active.name:'Register/select a project';pill.classList.toggle('tvx-apex-global-active',!!active);}
    root.document.querySelectorAll('[data-apex-project-select]').forEach(sel=>{if(sel.value!== (state.activeProjectId||''))sel.value=state.activeProjectId||'';});
    root.document.querySelectorAll('[data-apex-role-select]').forEach(sel=>{if(sel.value!==state.role)sel.value=state.role;});
  }
  function renderJobs() {
    root.document.querySelectorAll('.tvx-apex-job-list').forEach(el=>{const projectId=activeProject()?.id;el.outerHTML=jobsHtml(projectId);});
  }
  function renderHubManualStatus() {
    const p=activeProject(),el=$('tvxApexEngineeringInputStatus');if(!el||!p)return;const latest=p.engineeringInputs?.[0];el.textContent=latest?'Latest input revision: '+latest.id+' · '+latest.createdAt+' · REVIEW REQUIRED':'No engineering input revision saved yet.';
  }
  function renderPageNames() {
    for(const w of WORKSPACES){const host=$('tvxApexRoot-'+w.id);if(host&&!host.childElementCount)renderWorkspace(w.id);}
  }
  function route(page) {const button=root.document.querySelector('.nav button[data-page="'+page+'"]');if(button)button.click();else if(page==='designhub')root.document.querySelector('.nav button[data-page="designhub"]')?.click();}
  async function deleteDocument(id) {
    const p=requireProject(),doc=p.documents.find(x=>x.id===id);if(!doc)return;if(!root.confirm('Remove this document version record and its locally stored file? Original uploaded sources are never silently overwritten.'))return;
    p.documents=p.documents.filter(x=>x.id!==id);await deleteBlob(id);audit('DOCUMENT_VERSION_REMOVED',doc.name+' · '+doc.revision,p.id);persist();renderAll();
  }
  async function openPlot(id,options={}) {
    const p=requireProject(),doc=p.documents.find(x=>x.id===id);if(!doc||doc.extension!=='dxf')return {ok:false,error:'Document is not a DXF record.'};
    if(doc.storageStatus!=='STORED'){notice('DXF binary was not saved in this browser. Re-upload the source file before plotting.','warn');return {ok:false,error:'DXF binary is not stored.'};}
    let file=null;try{const blob=await getBlob(id);if(blob)file=new File([blob],doc.name,{type:doc.mime||'application/dxf',lastModified:Date.now()});}catch(e){notice('Cannot read locally stored DXF: '+e.message,'warn');return {ok:false,error:e.message};}
    if(!file){notice('Stored DXF binary is not available in IndexedDB. Re-upload this file.','warn');return {ok:false,error:'IndexedDB file missing.'};}
    const api=root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V122||root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V120;
    if(!api?.importFile){notice('DXF parser / Site Plotting engine is not loaded. Check v122 asset deployment and browser network errors.','warn');return {ok:false,error:'Plotting engine not loaded.'};}
    const result=await api.importFile(file);
    if(!result?.ok){notice('DXF stored, but geometry processing was blocked: '+(result?.error||'Unknown parser error'),'warn');doc.reviewStatus='DXF STORED · GEOMETRY EXTRACTION BLOCKED';if(doc.workflow)doc.workflow.overallStatus='EXTRACTION BLOCKED · SEE PLOTTER DIAGNOSTIC';persist();renderAll();return {ok:false,error:result?.error||'DXF parser failed'};}
    if(options.navigate!==false)route('siteplot');
    notice('DXF loaded into Site Plotting: '+result.entities+' supported entities · '+result.stages+' review / visualization stages.');return result;
  }
  async function handleUpload(form,filesOverride) {
    const fd=new FormData(form),input=form.querySelector('input[type=file]'),files=filesOverride?.length?filesOverride:(input?.files||[]);const meta={mode:fd.get('mode'),alternative:fd.get('alternative'),revision:fd.get('revision'),discipline:fd.get('discipline')};
    const button=form.querySelector('button[type=submit]'),status=$('tvxApexUploadStatus');if(button){button.disabled=true;button.textContent='Processing source files…';}if(status)status.textContent='Validating file(s), fingerprinting, extracting supported data and saving source versions…';
    try{
      const result=await uploadFiles(files,meta),stored=result.saved.length,failed=result.storageFailed.length,rejected=result.rejected.length;
      const summary=stored+' file(s) stored';notice(summary+(failed?' · '+failed+' storage failure(s)':'')+(rejected?' · '+rejected+' rejected':'')+'. Review each extraction status before use.',failed||rejected?'warn':'info');
      if(status)status.textContent=summary+' · parser-blocked: '+result.parseBlocked.length+' · storage-failed: '+failed+' · rejected: '+rejected+'. Original source files remain separate revision records.';
      const autoPlot=fd.get('autoPlot')==='on',dxfs=result.saved.filter(x=>x.extension==='dxf');
      if(autoPlot&&dxfs.length===1&&result.saved.length===1&&dxfs[0].storageStatus==='STORED')await openPlot(dxfs[0].id,{navigate:true});
      else if(dxfs.length>0&&status)status.textContent+=' DXF is stored and parsed where supported; use its “Open in Site Plotting” action to launch the animated field workflow.';
    }catch(e){notice(e.message||'Upload failed.','warn');if(status)status.textContent='UPLOAD NOT COMPLETED · '+(e.message||'Unknown error');}
    finally{if(button){button.disabled=false;button.textContent='Upload, classify & process';}if(input)input.value='';droppedUploadFiles.delete(form);}
  }
  function compareDocuments() {
    const p=requireProject(),a=p.documents.find(x=>x.id===$('tvxApexCompareA')?.value),b=p.documents.find(x=>x.id===$('tvxApexCompareB')?.value),out=$('tvxApexCompareResult');if(!a||!b||!out){if(out)out.textContent='Choose two different document versions.';return;}if(a.id===b.id){out.textContent='Choose two different versions.';return;}
    const same=a.hash===b.hash,parts=['A: '+a.alternative+' / '+a.revision+' / '+a.name,'B: '+b.alternative+' / '+b.revision+' / '+b.name,'File size: '+a.size+' vs '+b.size+' bytes','SHA-256 identity: '+(same?'MATCH':'DIFFERENT'),'Extraction: '+(a.extraction?.entityCount??'—')+' vs '+(b.extraction?.entityCount??'—')+' entities'];
    if(a.extension!==b.extension)parts.push('Format changed; geometry comparison not applicable.');else if(!['dxf','ifc'].includes(a.extension))parts.push('Geometry comparison NOT IMPLEMENTED for this format.');else parts.push('Entity-count comparison only; spatial geometry, dimensions, structural impact and clash differences are NOT VERIFIED.');
    out.innerHTML='<b>REVISION RECORD COMPARISON · NOT A GEOMETRY VALIDATION</b><br>'+parts.map(esc).join('<br>');audit('DESIGN_REVISION_COMPARED',a.name+' vs '+b.name,p.id);
  }
  function saveEngineeringInputs(form) {
    const p=requireProject(),d=Object.fromEntries(new FormData(form).entries());
    for(const key of ['length','width','floors','floorHeight'])if(safe(d[key])!==''&&(!Number.isFinite(Number(d[key]))||Number(d[key])<=0))throw new Error(key+' must be a positive numeric value.');
    if(safe(d.floors)!==''&&!Number.isInteger(Number(d.floors)))throw new Error('Number of floors must be an integer.');
    const source=p.documents.find(x=>x.id===d.sourceDocumentId)||null;
    const entry={id:uid('ENGDATA'),createdAt:isoNow(),createdBy:state.role,sourceStatus:'USER ENTERED · REVIEW REQUIRED',sourceDocumentId:source?.id||null,sourceDocumentHash:source?.hash||null,values:d};p.engineeringInputs.unshift(entry);
    if(source){source.manualCorrectionRefs=source.manualCorrectionRefs||[];source.manualCorrectionRefs.unshift(entry.id);if(source.workflow){const step=source.workflow.steps.find(x=>x.id==='correct');if(step){step.status='MANUAL INPUT REVISION LINKED · REVIEW REQUIRED';step.evidence='Engineering input '+entry.id+' linked; independent validation remains blocked.';}source.workflow.overallStatus='MANUAL CORRECTION SAVED · INDEPENDENT VALIDATION REQUIRED';}}
    persist();audit('ENGINEERING_INPUT_REVISION_SAVED',entry.id+' · source '+(source?.name||'not linked'),p.id);task('ENGINEERING_REVIEW_NOTIFICATION','Manual input revision ready for professional review',p.id);const el=$('tvxApexEngineeringInputStatus');if(el)el.textContent='Saved '+entry.id+' · '+(source?'LINKED TO '+source.name+' · ':'')+'REVIEW REQUIRED · '+entry.createdAt;notice('Engineering input revision saved; it is not independently validated.');
  }
  function saveSustainability(form) {
    const p=requireProject(),d=Object.fromEntries(new FormData(form).entries()),kwh=num(d.kwh),factor=num(d.factor),row={id:uid('SUS'),createdAt:isoNow(),values:d,operationalElectricityKgCO2e:kwh*factor,classification:'ESTIMATE FROM USER-ENTERED FACTOR'};p.sustainability.unshift(row);persist();audit('SUSTAINABILITY_SCENARIO_SAVED',row.id,p.id);const host=$('tvxApexSustainabilityResult');if(host)host.innerHTML='<div class="tvx-apex-result">Estimated operational electricity emissions: <b>'+fmt(row.operationalElectricityKgCO2e)+' kgCO₂e</b><small>kWh × user-entered factor · estimate only · no default factor applied</small></div>';notice('Sustainability scenario saved.');
  }
  function handleWorkspaceSubmit(form) {
    const ws=form.dataset.apexForm,fd=new FormData(form),row=Object.fromEntries(fd.entries());if(ws==='site'&&!row.reportDate)row.reportDate=new Date().toISOString().slice(0,10);const added=addRecord(ws,row);if(ws==='mep')notice('Preliminary MEP record saved as PROVISIONAL. Independent engineering review is required.');else notice('Record added: '+(added.id||ws));form.reset();
  }
  function createProjectSubmit(form) {
    const data=Object.fromEntries(new FormData(form).entries());const p=createProject(data);notice('Project registered: '+p.id);renderAll();
  }
  async function saveSitePhotos(input) {
    const p=requireProject(),files=Array.from(input.files||[]);if(!files.length)return;let ok=0;
    for(const file of files){if(!/^image\/(png|jpeg)$/i.test(file.type)||file.size>MAX_FILE_BYTES)continue;const id=uid('PHOTO'),hash=await fingerprint(file);try{await putBlob(id,file,p.id);p.documents.unshift({id,name:file.name,extension:fileExt(file.name),size:file.size,mime:file.type,hash,projectId:p.id,alternative:'Site Evidence',revision:'Photo '+new Date().toISOString().slice(0,10),discipline:'Site Operations',mode:'manual',uploadedAt:isoNow(),uploadedBy:state.role,extraction:{type:'Site photo evidence',extractionStatus:'IMAGE METADATA ONLY',parser:'Browser image record',notes:['No photogrammetry or automatic progress verification.']},reviewStatus:'EVIDENCE REVIEW REQUIRED'});ok++;}catch(_){}}
    persist();audit('SITE_PHOTO_EVIDENCE_ADDED',ok+' image records',p.id);const status=$('tvxApexSitePhotoStatus');if(status)status.textContent=ok+' photo(s) stored as local evidence records. Photogrammetry is not performed.';renderAll();
  }
  function exportProjectId(id) {
    const p=state.projects.find(x=>x.id===id);if(!p)return;const payload={exportedAt:isoNow(),containsBinaryFiles:false,project:p,audit:state.audit.filter(x=>x.projectId===id),jobs:state.jobs.filter(x=>x.projectId===id)};downloadBlob(id+'-metadata.json',new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  }
  function reviewDocument(id) {
    const p=requireProject(),doc=p.documents.find(x=>x.id===id);if(!doc)return;
    if(!['engineer','project_manager','director'].includes(state.role)){notice('Select an Engineer, Project Manager or Director local role to record a review. This is not authentication.','warn');return;}
    const promptText='Record what was checked and what remains unresolved. For DXF include source revision, entity/layer coverage, units, model-space status, local origin/CRS and drawing cross-check. This records source review only; it is not design approval:';
    const note=root.prompt(promptText,'Source file identity reviewed. Confirm units, coordinate system, layer mapping, all unsupported entities and drawing revision against the approved design before independent validation.');
    if(note===null)return;doc.reviewNote=safe(note);doc.reviewedBy=state.role;doc.reviewedAt=isoNow();doc.reviewStatus='SOURCE REVIEW RECORDED · NOT PROFESSIONAL DESIGN APPROVAL';
    if(!doc.workflow)doc.workflow=makeUploadWorkflow(doc.mode||'hybrid',doc.extraction,doc.storageStatus||'STORED',doc.hash);
    const sourceStep=doc.workflow.steps.find(x=>x.id==='correct');if(sourceStep){sourceStep.status='SOURCE REVIEW RECORDED · CORRECTIONS MAY STILL BE REQUIRED';sourceStep.evidence=doc.reviewNote;}
    doc.workflow.overallStatus='SOURCE REVIEW RECORDED · INDEPENDENT VALIDATION STILL BLOCKED';doc.workflow.acceptance='NOT APPROVED';
    audit('DOCUMENT_SOURCE_REVIEW_RECORDED',doc.name+' · '+doc.revision+' · '+doc.reviewNote,p.id);persist();renderAll();
  }
  function handleClick(target) {
    const action=target.closest('[data-apex-action]');if(action){mutateRecord(action.dataset.ws,action.dataset.id,action.dataset.apexAction);return;}
    const exp=target.closest('[data-apex-export]');if(exp){exportWorkspaceCsv(exp.dataset.apexExport);return;}
    const select=target.closest('[data-apex-select-project]');if(select){setActiveProject(select.dataset.apexSelectProject);return;}
    const expProject=target.closest('[data-apex-export-project]');if(expProject){exportProjectId(expProject.dataset.apexExportProject);return;}
    const go=target.closest('[data-apex-goto]');if(go){route(go.dataset.apexGoto);return;}
    const del=target.closest('[data-apex-delete-doc]');if(del){deleteDocument(del.dataset.apexDeleteDoc);return;}
    const open=target.closest('[data-apex-openplot]');if(open){open.disabled=true;openPlot(open.dataset.apexOpenplot).finally(()=>{if(open.isConnected)open.disabled=false;});return;}
    const review=target.closest('[data-apex-review-doc]');if(review){reviewDocument(review.dataset.apexReviewDoc);return;}
    if(target.closest('[data-apex-compare]')){compareDocuments();return;}
  }
  function bind() {
    root.document.addEventListener('submit',e=>{
      const form=e.target.closest('[data-apex-create-project],[data-apex-form],[data-apex-upload-form],[data-apex-engineering-inputs],[data-apex-sustainability]');if(!form)return;e.preventDefault();
      try{if(form.matches('[data-apex-create-project]'))createProjectSubmit(form);else if(form.matches('[data-apex-form]'))handleWorkspaceSubmit(form);else if(form.matches('[data-apex-upload-form]'))handleUpload(form,droppedUploadFiles.get(form));else if(form.matches('[data-apex-engineering-inputs]'))saveEngineeringInputs(form);else if(form.matches('[data-apex-sustainability]'))saveSustainability(form);}catch(err){notice(err.message||'Action could not be completed.','warn');}
    });
    root.document.addEventListener('change',e=>{
      const sel=e.target.closest('[data-apex-project-select]');if(sel){if(sel.value)setActiveProject(sel.value);return;}
      const role=e.target.closest('[data-apex-role-select]');if(role){state.role=ROLE_OPTIONS.some(x=>x[0]===role.value)?role.value:'viewer';persist();audit('LOCAL_ROLE_SELECTOR_CHANGED',state.role);renderAll();return;}
      const photos=e.target.closest('[data-apex-site-photos]');if(photos){saveSitePhotos(photos);return;}
      const mode=e.target.closest('select[name="mode"]');if(mode){const label=mode.closest('form')?.querySelector('.tvx-apex-form-actions .tvx-apex-note');if(label)label.textContent=mode.value==='hybrid'?'Hybrid: supported extraction + engineer review required.':mode.value==='auto'?'Automatic screening: unsupported scopes stay blocked.':'Manual: extraction skipped; enter sourced engineering data below.';}
    });
    root.document.addEventListener('click',e=>handleClick(e.target));
    root.document.addEventListener('dragover',e=>{const zone=e.target.closest?.('.tvx-apex-upload-zone');if(zone){e.preventDefault();zone.classList.add('is-dragover');}});
    root.document.addEventListener('dragleave',e=>{const zone=e.target.closest?.('.tvx-apex-upload-zone');if(zone)zone.classList.remove('is-dragover');});
    root.document.addEventListener('drop',e=>{const zone=e.target.closest?.('.tvx-apex-upload-zone');if(!zone)return;e.preventDefault();zone.classList.remove('is-dragover');const input=zone.querySelector('input[type=file]'),form=zone.closest('form[data-apex-upload-form]'),files=Array.from(e.dataTransfer?.files||[]);if(!files.length)return;if(form)droppedUploadFiles.set(form,files);let assigned=false;try{if(input&&typeof root.DataTransfer==='function'){const transfer=new root.DataTransfer();files.forEach(f=>transfer.items.add(f));input.files=transfer.files;assigned=input.files?.length===files.length;}}catch(_){}const label=zone.querySelector('small');if(label)label.textContent='Drop queue: '+files.map(f=>f.name).join(' · ')+(assigned?' · ready to upload':' · queued directly for upload');const status=$('tvxApexUploadStatus');if(status)status.textContent=files.length+' dropped file(s) queued. Press Upload, classify & process.';});
    root.document.addEventListener('change',e=>{const input=e.target.closest?.('.tvx-apex-upload-zone input[type=file]');if(input){const form=input.closest('form[data-apex-upload-form]');if(form)droppedUploadFiles.delete(form);const label=input.closest('.tvx-apex-upload-zone')?.querySelector('small');if(label)label.textContent=input.files?.length?Array.from(input.files).map(f=>f.name).join(' · '):'Selected source files will be stored as separate immutable revisions.';const status=$('tvxApexUploadStatus');if(status)status.textContent=input.files?.length?input.files.length+' file(s) selected. Hybrid processing will begin when you upload.':'Ready. Select one or more supported source files.';}});
    const globalProject=$('tvxApexGlobalProject');if(globalProject)globalProject.addEventListener('click',()=>route('pmp'));
    root.addEventListener('online',()=>renderAll());root.addEventListener('offline',()=>renderAll());
  }
  function bootstrap() {
    const required=['tvxApexRoot-pm','tvxApexRoot-qs','tvxApexRoot-proc','tvxApexRoot-site','tvxApexRoot-qa','tvxApexRoot-hse','tvxApexRoot-mep','tvxApexRoot-bim','tvxApexRoot-handover','tvxApexRoot-hub'];
    if(!required.every(id=>$(id)))return;
    bind();renderAll();
    if(!('indexedDB' in root))notice('IndexedDB unavailable: file binaries may not persist. Project text records remain in browser localStorage.','warn');
    if(!root.navigator.onLine)notice('Offline mode: local records remain available; no cloud synchronisation is configured.','warn');
    audit('PLATFORM_INITIALIZED','v'+VERSION+' · DXF intake + engineer-gated hybrid workflow');
  }
  const managedPages=new Set(['designhub','pmp','qs','procurement','siteops','qaqc','hse','mepfire','bimcoord','handover']);
  const api={version:VERSION,inspectUploadFile:(file,mode='hybrid')=>analyseUpload(file,mode),uploadDesignFiles:(files,meta={})=>uploadFiles(files,meta),buildUploadWorkflow:(mode,extraction,storageStatus='STORED',hash='')=>jsonClone(makeUploadWorkflow(mode,extraction,storageStatus,hash)),onNavigate:(name)=>{if(managedPages.has(name))renderAll();},registerProject:(data)=>jsonClone(createProject(data||{})),getActiveProject:()=>activeProject()?jsonClone(activeProject()):null,getProjects:()=>jsonClone(state.projects),setActiveProject,addRecord,exportProject,getStatus:()=>({version:VERSION,dxfParserVersion:root.TERRAVEX_FIELD_PLOTTING_ANIMATION_V122?.version||null,projects:state.projects.length,activeProjectId:state.activeProjectId,role:state.role,localOnly:true,serverDatabase:false,serverAuthentication:false})};
  root.TERRAVEX_APEX_CONSTRUCTION=api;
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',bootstrap,{once:true});else bootstrap();
})(typeof window!=='undefined'?window:null);
