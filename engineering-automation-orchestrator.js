/* TERRAVEX v76 — Engineering Automation Orchestrator
 * Shared, source-traceable review automation for Engineering Studio and Project Workspace.
 * Does not fabricate structural/MEP/geotechnical design outputs or professional approvals.
 */
(()=>{'use strict';
const VERSION='76.0.0';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,n=2)=>Number.isFinite(Number(v))?Number(v).toLocaleString(undefined,{maximumFractionDigits:n}):'—';
const STORE='tvx-engineering-automation-v74';
const DISCIPLINES=[
 {id:'rebar',n:'01',title:'REINFORCEMENT DETAILING & BBS',rx:/rebar|reinfor|bbs|bar.?bend|bar.?schedule/i,needs:['Verified member forces (Mu, Vu, Pu, torsion as applicable)','Material grades, exposure class and cover','Approved member-by-member reinforcement design','Anchorage, lap, hooks, bend and seismic detailing','Validated RCC design/detailing solver']},
 {id:'mep',n:'02',title:'MEP / FIRE / BUILDING SERVICES',rx:/mep|hvac|mechanical|electrical|plumb|fire|sprinkler|hydrant|duct|cable|lighting|sewer|water.?supply/i,needs:['Occupancy, climate and design conditions','Equipment and electrical load schedules','Hydraulic network, pump and drainage criteria','Fire strategy, hazard classification and equipment data','Validated MEP/electrical/fire sizing and coordination solvers']},
 {id:'boq',n:'03',title:'QUANTITY, BOQ & MEMBER DESIGN',rx:/boq|quantity|take.?off|cost|estimate|schedule|material|member/i,needs:['Verified dimensioned semantic model and units','Element classification and measurement rules','Material/workmanship specifications','Openings, deductions and waste basis','Current sourced rates, location, currency and date']},
 {id:'structural',n:'04',title:'STRUCTURAL ANALYSIS & MEMBER DESIGN',rx:/struct|frame|beam|column|slab|foundation|etabs|staad|sap|robot|analysis|load/i,needs:['Connected analytical geometry and releases','Supports, restraints, diaphragms and boundary conditions','Dead/live/wind/seismic and other load cases','Load combinations, mass source and governing code','Validated 3D FEM solver and independent checks']},
 {id:'geotech',n:'05',title:'GEOTECHNICAL & FOUNDATION DESIGN',rx:/geotech|soil|borehole|spt|cpt|foundation|pile|liquefaction|settlement|groundwater/i,needs:['Signed borehole/CPT/SPT logs and verified locations','Laboratory results and soil stratigraphy','Groundwater level and seasonal variation','Strength, stiffness, consolidation and permeability','Foundation loads and validated geotechnical solver']},
 {id:'survey',n:'06',title:'SURVEY & SITE ENGINEERING',rx:/survey|topograph|contour|boundary|benchmark|coordinate|level|site.?plan|utility|setting.?out|earthwork/i,needs:['Signed survey/control network and survey date','Coordinate reference system, projection and datum','Verified legal boundary, benchmark and reduced levels','Topographic points, breaklines and accuracy metadata','Utility, easement, access and site constraints']},
 {id:'energy',n:'07',title:'ENERGY, THERMAL & ENVIRONMENTAL',rx:/energy|thermal|environment|weather|climate|daylight|solar|carbon|envelope|u.?value|ventilation|acoustic/i,needs:['Location and validated weather/climate file','Envelope build-up, glazing, shading and thermal properties','Occupancy, schedules, internal gains and HVAC efficiencies','Ventilation, daylight and operating assumptions','Validated building-energy/thermal/environmental solver']}
];
let studioAudit=null,workspaceAudit=null,studioFingerprint='',lastAutoRunFingerprint='',studioTimer=0,workspaceTimer=0,autoRun=true,solverRunBusy=false,workspaceLast=null;
function loadPrefs(){try{const x=JSON.parse(localStorage.getItem(STORE)||'{}');autoRun=x.autoRun!==false;}catch{autoRun=true;}}
function savePrefs(){try{localStorage.setItem(STORE,JSON.stringify({autoRun,updatedAt:new Date().toISOString()}));}catch{}}
function area2(poly){let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=p[0]*q[1]-q[0]*p[1];}return Math.abs(a)/2;}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function segmentsCross(a,b,c,d){const eps=1e-9,o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);return ((o1>eps&&o2< -eps)||(o1< -eps&&o2>eps))&&((o3>eps&&o4< -eps)||(o3< -eps&&o4>eps));}
function polygonSelfIntersects(poly){if(!Array.isArray(poly)||poly.length<4)return false;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];for(let j=i+1;j<poly.length;j++){if(j===i||j===(i+1)%poly.length||i===(j+1)%poly.length)continue;const c=poly[j],d=poly[(j+1)%poly.length];if(segmentsCross(a,b,c,d))return true;}}return false;}
function issue(id,severity,title,detail,source='TERRAVEX model / current inputs'){return{id,severity,title,detail,source};}
function auditModel(model,selected){const issues=[],checks=[];const add=(i)=>issues.push(i),check=(id,ok,severity,title,detail)=>{checks.push({id,status:ok?'PASS':'FLAGGED',title,detail});if(!ok)add(issue(id,severity,title,detail));};
 if(!model||!Array.isArray(model.sitePoints)||model.sitePoints.length<3){add(issue('MODEL-001','BLOCKED','No valid calculated building model','Run a successful Section 01 calculation before automatic design review.'));return{version:VERSION,createdAt:new Date().toISOString(),status:'BLOCKED',issues,checks,model:null,selected:selected||null,counts:{blocked:1,critical:0,warning:0,info:0},classification:'NO MODEL'};}
 const p=model.sitePoints,floors=Number(model.floors),fh=Number(model.floorHeight),plot=Number(model.plotArea),foot=Number(model.footprint),gfa=Number(model.gfa),coverage=Number(model.coverage),height=Number(model.height),perim=Number(model.perimeter);
 check('GEO-001',p.length>=3,'BLOCKED','Plot polygon has at least three vertices',`Detected ${p.length} site-polygon vertices.`);
 check('GEO-002',!polygonSelfIntersects(p),'BLOCKED','Plot polygon does not self-intersect','Self-intersection check applied to the current mathematical site polygon.');
 const polyArea=area2(p);check('GEO-003',Number.isFinite(plot)&&Math.abs(polyArea-plot)<=Math.max(.01,plot*1e-5),'WARNING','Plot area matches polygon area',`Independent polygon area ${fmt(polyArea,3)} m² versus model area ${fmt(plot,3)} m².`);
 check('DIM-001',Number.isInteger(floors)&&floors>=1&&floors<=100,'BLOCKED','Storey count is valid',`Current storey count: ${floors}.`);
 check('DIM-002',Number.isFinite(fh)&&fh>=2&&fh<=8,'WARNING','Floor-to-floor height is within application input bounds',`Current value: ${fmt(fh,3)} m; validate against approved architectural sections.`);
 check('DIM-003',Number.isFinite(height)&&Math.abs(height-floors*fh)<=.001,'WARNING','Total concept height equals storeys × floor height',`Stored height ${fmt(height,3)} m; recomputed ${fmt(floors*fh,3)} m.`);
 check('AREA-001',Number.isFinite(foot)&&foot>0&&foot<=plot,'BLOCKED','Footprint area is positive and not larger than plot area',`Plot ${fmt(plot)} m²; footprint ${fmt(foot)} m².`);
 check('AREA-002',Number.isFinite(coverage)&&coverage>0&&coverage<=100,'BLOCKED','Site coverage is within 0–100%',`Current target coverage: ${fmt(coverage)}%.`);
 check('AREA-003',Number.isFinite(gfa)&&Math.abs(gfa-foot*floors)<=Math.max(.02,gfa*1e-5),'WARNING','GFA arithmetic consistency',`Stored GFA ${fmt(gfa)} m²; footprint × storeys ${fmt(foot*floors)} m². Voids/core/parking deductions are not represented.`);
 check('AREA-004',Number.isFinite(model.far)&&Math.abs(model.far-(gfa/plot))<=Math.max(.0001,Math.abs(model.far)*1e-5),'WARNING','FAR arithmetic consistency',`Stored FAR ${fmt(model.far,4)}; recomputed ${fmt(gfa/plot,4)}.`);
 check('GEO-004',Number.isFinite(perim)&&perim>0,'WARNING','Plot perimeter exists','Perimeter is mathematically derived from the current plot polygon; it is not a cadastral survey.');
 const assumed=!String(model.autoAssumptions?.source||'').toUpperCase().includes('USER-ENTERED');
 if(assumed)add(issue('SUR-001','WARNING','Plot / footprint dimensions are auto-assumed','Replace typology-generated values with a signed topographic/cadastral survey. Current area calculations are exact only for the assumed polygon.'));
 else add(issue('SUR-002','WARNING','User-entered dimensions are not survey-certified','Attach licensed survey, CRS, datum, boundary control and benchmark evidence.'));
 const hasCode=!!(document.getElementById('tvxMansionJurisdiction')?.value&&document.getElementById('tvxMansionCodeProfile')?.value);
 if(!hasCode)add(issue('CODE-001','BLOCKED','Jurisdiction / adopted code basis is incomplete','Select the project jurisdiction and adopted code edition / national annex, then verify authority amendments.'));
 else add(issue('CODE-002','WARNING','Code selection requires clause-level verification','The present concept engine does not automatically prove full clause compliance. Confirm adopted edition and local amendments.'));
 const latRaw=model.latitude,lonRaw=model.longitude,hasCoords=latRaw!==null&&latRaw!==undefined&&latRaw!==''&&lonRaw!==null&&lonRaw!==undefined&&lonRaw!==''&&Number.isFinite(Number(latRaw))&&Number.isFinite(Number(lonRaw))&&Number(latRaw)>=-90&&Number(latRaw)<=90&&Number(lonRaw)>=-180&&Number(lonRaw)<=180;if(!hasCoords)add(issue('SITE-001','WARNING','Site coordinates and survey datum are not supplied or valid','A 3D Earth camera centre is not a survey control point. Provide verified coordinates, projection and vertical datum.'));
 else add(issue('SITE-002','WARNING','Coordinates are present but survey control is unverified','Confirm CRS, projection, vertical datum, control points and signed survey before setting out.'));
 add(issue('GEO-TECH-001','BLOCKED','Geotechnical design is not available from the concept model','Boreholes/CPT/SPT, laboratory tests, groundwater, design parameters, foundation loads and a validated solver are required.'));
 add(issue('STR-001','BLOCKED','Full 3D structural design has not been run','The selected concept does not provide complete member connectivity, supports, diaphragm, load paths, load combinations or full 3D FEM results.'));
 add(issue('REBAR-001','BLOCKED','Automatic reinforcement demand is not calculated','Member-specific Mu/Vu/Pu/torsion, fck/fy, exposure, cover and a validated RCC design/detailing solver are required.'));
 add(issue('MEP-001','BLOCKED','MEP / fire service design is not calculated','Occupancy, equipment schedules, demand criteria, routes, fire strategy and discipline-specific sizing engines are required.'));
 add(issue('BOQ-001','WARNING','Current finish allowances are not a construction BOQ','Concrete, reinforcement, structural steel, earthwork, MEP, fire, openings and verified specifications are not quantified by the concept report.'));
 add(issue('LIFE-001','BLOCKED','Fire / egress / accessibility compliance is not calculated','Occupant load, exit capacity, travel distance, fire compartments, accessibility and authority criteria need project-specific assessment.'));
 add(issue('ENV-001','WARNING','Energy / thermal / environmental performance is not simulated','Verified weather file, envelope assemblies, glazing, occupancy schedules and a validated simulation engine are required.'));
 if(floors>=16)add(issue('HEIGHT-001','WARNING','Specialist tall-building studies are required',`${floors}-storey concept requires project-specific wind/seismic, dynamic, geotechnical, fire/life-safety, vertical transport and independent peer review.`));
 if(floors>=31)add(issue('HEIGHT-002','BLOCKED','Very-tall building specialist design gate',`At ${floors} storeys, specialist wind/dynamic/evacuation studies and advanced multi-discipline review are mandatory project gates; this app does not perform them.`));
 const layout=window.TERRAVEX_ENGINEERING_STUDIO?.getFloorPlanArrangementSummary?.(model);(layout?.warnings||[]).forEach((w,i)=>add(issue('ARCH-'+String(i+1).padStart(3,'0'),'WARNING','Floor-plan limitation',w)));
 if(!selected)add(issue('DESIGN-001','INFO','No catalogue design component selected','The base Engineering Studio model is being reviewed. Select a category design to add its schematic overlay.'));
 else add(issue('DESIGN-002','WARNING','Selected catalogue item remains schematic','Catalogue components are PDF-derived design-family choices; their visual overlay does not establish actual room geometry, member sizing or product specifications.'));
 const counts={blocked:issues.filter(x=>x.severity==='BLOCKED').length,critical:issues.filter(x=>x.severity==='CRITICAL').length,warning:issues.filter(x=>x.severity==='WARNING').length,info:issues.filter(x=>x.severity==='INFO').length};
 return{version:VERSION,createdAt:new Date().toISOString(),status:counts.blocked?'BLOCKED_WITH_OPEN_ITEMS':'PRELIMINARY_WITH_OPEN_ITEMS',issues,checks,model:{projectTitle:model.projectTitle,buildingUse:model.buildingUse,shape:model.shape,storeys:floors,floorHeightM:fh,totalConceptHeightM:height,plotAreaM2:plot,footprintM2:foot,grossFloorAreaM2:gfa,coveragePercent:coverage,far:model.far,dimensionSource:model.autoAssumptions?.source||'UNKNOWN'},selected:selected?{id:selected.id||null,name:selected.name||'',category:selected.category||'',components:selected.components?.map(x=>({id:x.id,name:x.name,category:x.category}))||[]}:null,counts,classification:'CONCEPT / PRELIMINARY ENGINEERING READINESS REVIEW · NOT A STRUCTURAL DESIGN OR CONSTRUCTION APPROVAL'};}
function dxfSafe(s){return String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[\r\n\u0000-\u001f]/g,' ').replace(/[<>]/g,'').replace(/[^\x20-\x7E]/g,' ').replace(/\s+/g,' ').trim();}

function splitDxfEntityChunks(base){
 const startMark='0\nSECTION\n2\nENTITIES\n',start=base.indexOf(startMark);
 const end=start>=0?base.indexOf('0\nENDSEC',start+startMark.length):-1;
 if(start<0||end<0)return null;
 const body=base.slice(start+startMark.length,end).replace(/\r\n/g,'\n');
 const rows=body.split('\n');let chunks=[],current=[];
 for(let i=0;i+1<rows.length;i+=2){
  const pair=[rows[i],rows[i+1]];
  if(Number(String(pair[0]).trim())===0&&current.length){chunks.push(current.join('\n')+'\n');current=pair;}
  else current.push(...pair);
 }
 if(current.length)chunks.push(current.join('\n')+'\n');
 return{start:start+startMark.length,end,chunks};
}
function dxfChunkField(chunk,code){
 const rows=chunk.replace(/\r\n/g,'\n').split('\n');
 for(let i=2;i+1<rows.length;i+=2)if(Number(String(rows[i]).trim())===code)return rows[i+1];
 return '';
}
function removePriorReviewEntities(base){
 const parsed=splitDxfEntityChunks(base);if(!parsed)return base;
 const hasLegacy=parsed.chunks.some(chunk=>/^\s*TERRAVEX\s+V\d+(?:\.\d+)?\s+ENGINEERING REVIEW\b/i.test(dxfChunkField(chunk,1)));
 const kept=parsed.chunks.filter(chunk=>{
  const type=String(chunk.split(/\r?\n/)[1]||'').trim().toUpperCase();
  const layer=String(dxfChunkField(chunk,8)||'').trim().toUpperCase();
  const value=String(dxfChunkField(chunk,1)||'').trim();
  if(layer==='TVX_REVIEW_REPORT')return false;
  if(!hasLegacy||type!=='TEXT'||layer!=='NOTES')return true;
  const isLegacyHeader=/^TERRAVEX\s+V\d+(?:\.\d+)?\s+ENGINEERING REVIEW\b/i.test(value);
  const isLegacySummary=/^(?:STATUS\s+.*\|\s*BLOCKED\s+\d+\s*\|\s*WARNINGS\s+\d+|PROJECT\s+.*STOREYS\s*\|\s*CONCEPT HEIGHT|PROJECT-LEVEL FLAGS\b)/i.test(value);
  const isLegacyIssue=/^[A-Z][A-Z0-9-]{1,24}\s+\[(?:BLOCKED|WARNING|INFO)\]\s+/i.test(value);
  return !(isLegacyHeader||isLegacySummary||isLegacyIssue);
 });
 return base.slice(0,parsed.start)+kept.join('')+base.slice(parsed.end);
}
function parseDxfEntityBounds(base){
 const parsed=splitDxfEntityChunks(base);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const add=(x,y)=>{if(Number.isFinite(x)&&Number.isFinite(y)){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}};
 if(parsed){
  for(const chunk of parsed.chunks){
   const rows=chunk.replace(/\r\n/g,'\n').split('\n'),pairs=[];
   for(let i=2;i+1<rows.length;i+=2)pairs.push([Number(String(rows[i]).trim()),rows[i+1]]);
   for(let i=0;i<pairs.length;i++){
    const code=pairs[i][0];
    if(code>=10&&code<=13){
     const yPair=pairs.find(p=>p[0]===code+10);
     if(yPair)add(Number(pairs[i][1]),Number(yPair[1]));
    }
   }
   const type=String(rows[1]||'').trim().toUpperCase();
   if(type==='TEXT'){
    const get=code=>pairs.find(p=>p[0]===code)?.[1];
    const x=Number(get(10)),y=Number(get(20)),h=Math.max(.2,Number(get(40))||.5);
    const text=String(get(1)||''),rot=(Number(get(50))||0)*Math.PI/180;
    const width=text.length*h*.82;
    const projectedWidth=Math.abs(width*Math.cos(rot))+Math.abs(h*Math.sin(rot));
    const projectedHeight=Math.abs(width*Math.sin(rot))+Math.abs(h*Math.cos(rot));
    if(Number.isFinite(x)&&Number.isFinite(y)){maxX=Math.max(maxX,x+projectedWidth);minX=Math.min(minX,x);minY=Math.min(minY,y-projectedHeight*.25);maxY=Math.max(maxY,y+projectedHeight*1.1);}
   }
  }
 }
 // Use declared extents only as a fallback; stale header extents must not push each new report farther away.
 if(!Number.isFinite(minX)){
  const exMin=base.match(/9\n\$EXTMIN\n10\n([^\n]+)\n20\n([^\n]+)/),exMax=base.match(/9\n\$EXTMAX\n10\n([^\n]+)\n20\n([^\n]+)/);
  if(exMin)add(Number(exMin[1]),Number(exMin[2]));if(exMax)add(Number(exMax[1]),Number(exMax[2]));
 }
 if(!Number.isFinite(minX))return{minX:-1,minY:-1,maxX:1,maxY:1};
 return{minX,minY,maxX,maxY};
}
function wrapCadText(value,maxChars){
 const safe=dxfSafe(value);if(!safe)return[''];const words=safe.split(/\s+/);const lines=[];let line='';
 for(let word of words){
  while(word.length>maxChars){if(line){lines.push(line);line='';}lines.push(word.slice(0,maxChars));word=word.slice(maxChars);}
  if(!word)continue;
  if(!line)line=word;
  else if((line+' '+word).length<=maxChars)line+=' '+word;
  else{lines.push(line);line=word;}
 }
 if(line)lines.push(line);return lines;
}
function updateDxfHeaderExtents(base,ext){
 const replace=(marker,x,y)=>{const re=new RegExp(`(9\\n\\$${marker}\\n10\\n)([^\\n]+)(\\n20\\n)([^\\n]+)(\\n30\\n)([^\\n]+)`);return base.replace(re,(_,a,oldX,b,oldY,c,z)=>a+String(Math.min(Number(oldX),x))+b+String(marker==='EXTMIN'?Math.min(Number(oldY),y):Math.max(Number(oldY),y))+c+z);};
 base=replace('EXTMIN',ext.minX,ext.minY);
 base=base.replace(/(9\n\$EXTMAX\n10\n)([^\n]+)(\n20\n)([^\n]+)(\n30\n)([^\n]+)/,(_,a,oldX,b,oldY,c,z)=>a+String(Math.max(Number(oldX),ext.maxX))+b+String(Math.max(Number(oldY),ext.maxY))+c+z);
 return base;
}
function ensureDxfLayer(base,layerName){
 const tableStart=base.indexOf('0\nTABLE\n2\nLAYER\n');
 if(tableStart<0)return base;
 const tableEnd=base.indexOf('0\nENDTAB',tableStart);
 if(tableEnd<0)return base;
 const table=base.slice(tableStart,tableEnd);
 if(new RegExp(`\\n2\\n${layerName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}\\n`).test(table))return base;
 const header=table.match(/^0\nTABLE\n2\nLAYER\n70\n(\d+)\n/);
 let updated=base;
 if(header){
  const count=Number(header[1])+1;
  updated=updated.slice(0,tableStart)+table.replace(/^0\nTABLE\n2\nLAYER\n70\n\d+\n/,`0\nTABLE\n2\nLAYER\n70\n${count}\n`)+updated.slice(tableEnd);
 }
 const newEnd=updated.indexOf('0\nENDTAB',tableStart);
 const record=`0\nLAYER\n2\n${layerName}\n70\n0\n62\n7\n6\nCONTINUOUS\n`;
 return updated.slice(0,newEnd)+record+updated.slice(newEnd);
}
function appendDxfNotes(base,review,model,mode){
 if(typeof base!=='string'||!base.includes('0\nENDSEC\n0\nEOF'))throw new Error('Existing DXF builder did not return a supported R12 drawing.');
 // Remove any stale generated review register before measuring the design bounds.
 let clean=removePriorReviewEntities(base);
 const bounds=parseDxfEntityBounds(clean),span=Math.max(bounds.maxX-bounds.minX,bounds.maxY-bounds.minY,1);
 const ht=Math.max(.42,Math.min(.58,span*.007)),lineStep=ht*1.45,maxChars=72,pad=Math.max(1.2,ht*2.3);
 const sourceLines=[
  `TERRAVEX V76 ENGINEERING REVIEW | ${String(mode||'3D').toUpperCase()}`,
  `STATUS ${review?.status||'REVIEW UNAVAILABLE'} | BLOCKED ${review?.counts?.blocked??0} | WARNINGS ${review?.counts?.warning??0}`,
  `PROJECT ${model?.projectTitle||'UNTITLED'} | ${model?.floors??'—'} STOREYS | CONCEPT HEIGHT ${fmt(model?.height,2)} m`,
  'PROJECT-LEVEL FLAGS | NOT MEMBER-LOCALIZED | NOT FOR CONSTRUCTION',
  ...(review?.issues||[]).slice(0,24).map(i=>`${i.id} [${i.severity}] ${i.title}: ${i.detail}`)
 ];
 const lines=sourceLines.flatMap(line=>wrapCadText(line,maxChars));
 const widest=Math.max(1,...lines.map(line=>line.length)),panelWidth=widest*ht*.82+pad*2;
 // Dedicated report register: its left edge starts beyond the complete drawing/text bounds.
 const gap=Math.max(8,Math.min(18,span*.10)),panelX=bounds.maxX+gap,panelTop=bounds.maxY+Math.max(1.5,ht*2);
 const textX=panelX+pad,textTop=panelTop-pad;
 const panelBottom=textTop-(lines.length-1)*lineStep-pad;
 const layer='TVX_REVIEW_REPORT';
 let ent='';
 const line=(a,b)=>`0\nLINE\n8\n${layer}\n10\n${a[0].toFixed(4)}\n20\n${a[1].toFixed(4)}\n30\n0\n11\n${b[0].toFixed(4)}\n21\n${b[1].toFixed(4)}\n31\n0\n`;
 // Four-sided frame: report remains visually separate from every model annotation.
 ent+=line([panelX,panelTop],[panelX+panelWidth,panelTop]);
 ent+=line([panelX+panelWidth,panelTop],[panelX+panelWidth,panelBottom]);
 ent+=line([panelX+panelWidth,panelBottom],[panelX,panelBottom]);
 ent+=line([panelX,panelBottom],[panelX,panelTop]);
 lines.forEach((text,i)=>{const yy=textTop-i*lineStep;ent+=`0\nTEXT\n8\n${layer}\n10\n${textX.toFixed(4)}\n20\n${yy.toFixed(4)}\n30\n0\n40\n${ht.toFixed(4)}\n7\nStandard\n1\n${dxfSafe(text)}\n`;});
 const tail='0\nENDSEC\n0\nEOF',pos=clean.lastIndexOf(tail);if(pos<0)throw new Error('Could not locate the R12 ENTITIES terminator.');
 clean=ensureDxfLayer(clean,layer);
 const insertAt=clean.lastIndexOf(tail);
 let output=clean.slice(0,insertAt)+ent+clean.slice(insertAt);
 const bottomY=Math.min(bounds.minY,panelBottom),maxX=panelX+panelWidth,maxY=Math.max(bounds.maxY,panelTop);
 output=updateDxfHeaderExtents(output,{minX:bounds.minX,minY:bottomY,maxX,maxY});
 return output;
}

function polygonPoints(points){return points.map(p=>p.map(Number).join(',')).join(' ');}
function build2dSvg(model,review){const api=window.TERRAVEX_ENGINEERING_STUDIO,L=api?.getPlanLayout?.(model),pts=L?.sitePoints||model.sitePoints,fp=L?.footprintPoints||model.sitePoints.map(p=>[p[0]*Math.sqrt(model.coverage/100),p[1]*Math.sqrt(model.coverage/100)]);const all=[...pts,...fp],minX=Math.min(...all.map(p=>p[0])),maxX=Math.max(...all.map(p=>p[0])),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1])),w=Math.max(maxX-minX,1),h=Math.max(maxY-minY,1),sx=480/w,sy=360/h,s=Math.min(sx,sy),ox=36+(480-w*s)/2,oy=400-(360-h*s)/2;const projectXY=p=>[Number((ox+(p[0]-minX)*s).toFixed(2)),Number((oy-(p[1]-minY)*s).toFixed(2))],project=p=>projectXY(p).join(',');const zones=(L?.zones||[]).map(z=>{const c=projectXY(z.centroid||z.points?.[0]||[0,0]);return `<polygon points="${polygonPoints(z.points.map(projectXY))}" fill="#1c7186" fill-opacity=".16" stroke="#3dc4d6" stroke-width="1.4"/><text x="${c[0]}" y="${c[1]}" fill="#d8f6fc" font-size="9">${esc(z.label)}</text>`;}).join('');const issues=review.issues.slice(0,18).map((i,n)=>`<text x="550" y="${75+n*19}" fill="${i.severity==='BLOCKED'?'#ff8c82':i.severity==='WARNING'?'#f5c36a':'#82d9b1'}" font-size="10">${esc(i.id)} · ${esc(i.title.slice(0,44))}</text>`).join('');const site=pts.map(project).join(' '),foot=fp.map(project).join(' ');return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 520" role="img" aria-label="TERRAVEX annotated 2D project review plan"><rect width="1000" height="520" fill="#071521"/><text x="28" y="30" fill="#e9f5f8" font-size="17" font-weight="bold">${esc(model.projectTitle||'Engineering project')} · 2D REVIEW PLAN</text><text x="28" y="50" fill="#9fc4d2" font-size="10">CONCEPT GEOMETRY / PROJECT-LEVEL REVIEW FLAGS · UNITS m · NOT FOR CONSTRUCTION</text><polygon points="${site}" fill="none" stroke="#82b5c9" stroke-width="2"/><polygon points="${foot}" fill="#18566b" fill-opacity=".38" stroke="#43deef" stroke-width="2"/>${zones}<line x1="520" y1="65" x2="520" y2="480" stroke="#294a5c"/><text x="550" y="48" fill="#e9f5f8" font-size="13" font-weight="bold">AUTOMATIC REVIEW FLAGS</text>${issues}<text x="28" y="492" fill="#9fc4d2" font-size="10">Plot ${fmt(model.plotArea)} m² · Footprint ${fmt(model.footprint)} m² · GFA ${fmt(model.gfa)} m² · ${model.floors} storeys · Height ${fmt(model.height)} m</text><text x="550" y="492" fill="#ffbd75" font-size="10">Project-level flags are not localized to structural members.</text></svg>`;}
function build3dSvg(model,review){const poly=model.sitePoints||[],scale=Math.sqrt(Number(model.coverage||0)/100),foot=poly.map(p=>[p[0]*scale,p[1]*scale]),z=Math.max(Number(model.height)||0,1),floors=Math.max(1,Number(model.floors)||1),minX=Math.min(...foot.map(p=>p[0])),maxX=Math.max(...foot.map(p=>p[0])),minY=Math.min(...foot.map(p=>p[1])),maxY=Math.max(...foot.map(p=>p[1])),span=Math.max(maxX-minX,maxY-minY,1),proj=p=>[360+(p[0]-p[1])*.8,270+(p[0]+p[1])*.32-p[2]*Math.min(220/z,.18)],line=(a,b,c)=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="1.7"/>`;let geometry='',base=foot.map(p=>proj([p[0],p[1],0])),top=foot.map(p=>proj([p[0],p[1],z]));for(let i=0;i<foot.length;i++){const j=(i+1)%foot.length;geometry+=line(base[i],base[j],'#3f93ad')+line(top[i],top[j],'#45ddec')+line(base[i],top[i],'#70b4c6');}for(let f=1;f<floors;f++){const level=foot.map(p=>proj([p[0],p[1],z*f/floors]));for(let i=0;i<level.length;i++)geometry+=line(level[i],level[(i+1)%level.length],'#e0b36d');}const issues=review.issues.slice(0,18).map((i,n)=>`<text x="650" y="${65+n*19}" fill="${i.severity==='BLOCKED'?'#ff8c82':i.severity==='WARNING'?'#f5c36a':'#82d9b1'}" font-size="10">${esc(i.id)} · ${esc(i.title.slice(0,42))}</text>`).join('');return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 520" role="img" aria-label="TERRAVEX annotated conceptual 3D massing review"><rect width="1100" height="520" fill="#071521"/><text x="28" y="30" fill="#e9f5f8" font-size="17" font-weight="bold">${esc(model.projectTitle||'Engineering project')} · 3D REVIEW MASSING</text><text x="28" y="50" fill="#9fc4d2" font-size="10">COORDINATE-BASED CONCEPT EXTRUSION · NOT A STRUCTURAL FEM / BIM SOLID</text>${geometry}<line x1="620" y1="55" x2="620" y2="480" stroke="#294a5c"/><text x="650" y="42" fill="#e9f5f8" font-size="13" font-weight="bold">ENGINEERING REVIEW FLAGS</text>${issues}<text x="28" y="492" fill="#9fc4d2" font-size="10">X span ${fmt(maxX-minX)} · Y span ${fmt(maxY-minY)} · Z ${fmt(z)} m (source model basis) · ${floors} levels</text><text x="650" y="492" fill="#ffbd75" font-size="10">Schematic massing only · issue flags are not member-specific.</text></svg>`;}
function reportHtml(review){const rows=review.issues.map(i=>`<tr><td>${esc(i.id)}</td><td>${esc(i.severity)}</td><td>${esc(i.title)}</td><td>${esc(i.detail)}</td><td>${esc(i.source)}</td></tr>`).join(''),checks=review.checks.map(c=>`<tr><td>${esc(c.id)}</td><td>${esc(c.title)}</td><td>${esc(c.status)}</td><td>${esc(c.detail)}</td></tr>`).join('');return`<!doctype html><html><head><meta charset="utf-8"><title>TERRAVEX Automated Engineering Review</title><style>body{font:14px/1.5 Arial,sans-serif;max-width:1100px;margin:30px auto;padding:0 18px;color:#183042}h1,h2{color:#164a66}table{width:100%;border-collapse:collapse;font-size:12px;margin:12px 0}td,th{border:1px solid #cbd8df;padding:7px;text-align:left;vertical-align:top}th{background:#edf3f6}.warning{padding:14px;border-left:4px solid #c98732;background:#fff3df}.blocked{color:#a33}button{padding:10px}@media print{button{display:none}body{margin:0;max-width:none}}</style></head><body><h1>TERRAVEX · Automated Engineering Review</h1><h2>${esc(review.model?.projectTitle||'Project')}</h2><p>Generated ${esc(review.createdAt)} · v${VERSION}</p><div class="warning"><b>${esc(review.classification)}</b><br>Automated readiness review, arithmetic/geometry checks and evidence-gap register only. This is not a design certificate, permit, tender issue or construction approval. Project-level flags are not localized to member coordinates.</div><p>Model: ${esc(review.model?.buildingUse||'—')} · ${esc(review.model?.storeys||'—')} storeys · ${esc(review.model?.shape||'—')} · ${fmt(review.model?.plotAreaM2)} m² plot · ${fmt(review.model?.footprintM2)} m² footprint · ${fmt(review.model?.grossFloorAreaM2)} m² GFA · ${fmt(review.model?.totalConceptHeightM)} m concept height.</p><p>Issue counts: ${review.counts.blocked} blocked · ${review.counts.warning} warnings · ${review.counts.info} info.</p><h2>Automated checks</h2><table><thead><tr><th>ID</th><th>Check</th><th>Status</th><th>Result</th></tr></thead><tbody>${checks}</tbody></table><h2>Issues and required actions</h2><table><thead><tr><th>ID</th><th>Severity</th><th>Issue</th><th>Required action</th><th>Source</th></tr></thead><tbody>${rows}</tbody></table><h2>Discipline limitations</h2><p>Structural FEM, RCC/steel member design, rebar demand, geotechnical capacity/settlement, MEP/fire sizing, full BOQ, survey certification and energy simulation require their own verified data and validated solvers. Missing results have not been fabricated.</p><p>Release status: <b>RELEASE BLOCKED PENDING QUALIFIED DISCIPLINE REVIEW</b>.</p></body></html>`;}
function download(name,data,type){const blob=data instanceof Blob?data:new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);return true;}
function renderStudio(review){const host=$('tvxStudioAutoReview');if(!host)return;studioAudit=review;if(!review?.model){host.innerHTML='<div class="tvx-auto-empty">Calculate a valid Section 01 design to run automated checks.</div>';return;}const issues=review.issues.map(i=>`<div class="tvx-auto-issue ${i.severity.toLowerCase()}"><div><b>${esc(i.id)} · ${esc(i.title)}</b><span>${esc(i.detail)}</span></div><em>${esc(i.severity)}</em></div>`).join('');const model=window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.();let two='',three='';try{two=build2dSvg(model,review);three=build3dSvg(model,review);}catch(e){two=`<div class="tvx-auto-empty">2D preview unavailable: ${esc(e.message)}</div>`;three=`<div class="tvx-auto-empty">3D preview unavailable: ${esc(e.message)}</div>`;}host.innerHTML=`<div class="tvx-auto-head"><div><div class="eyebrow">ENGINEERING STUDIO / AUTO-TRIGGERED REVIEW</div><h3>DESIGN INTELLIGENCE · AUTOMATED CHECKS & DRAWING ANNOTATIONS</h3><p>${esc(review.model.projectTitle||'Project')} · ${esc(review.selected?.name||'Base Section 01 design')} · ${esc(review.createdAt)}</p></div><span class="tvx-auto-status ${review.counts.blocked?'blocked':'partial'}">${esc(review.status)}</span></div><div class="tvx-auto-counts"><div><b>${review.checks.filter(x=>x.status==='PASS').length}</b><small>CHECKS PASS</small></div><div><b>${review.counts.blocked}</b><small>BLOCKED / MISSING</small></div><div><b>${review.counts.warning}</b><small>WARNINGS</small></div><div><b>${review.counts.info}</b><small>INFO</small></div></div><label class="tvx-auto-toggle"><input type="checkbox" id="tvxStudioAutoRunToggle" ${autoRun?'checked':''}> Automatically run eligible bounded solver workflows after design selection / recalculation</label><div class="tvx-auto-views"><div class="tvx-auto-view"><b>02 / ANNOTATED 2D REVIEW PLAN</b><div class="tvx-auto-svg">${two}</div></div><div class="tvx-auto-view"><b>03 / ANNOTATED 3D CONCEPT MASSING</b><div class="tvx-auto-svg">${three}</div></div></div><div class="tvx-auto-issue-list"><b>DETECTED MODEL ISSUES & REQUIRED ENGINEERING WORK</b>${issues}</div><div class="tvx-auto-actions"><button class="btn" id="tvxStudioAutoRefresh">↻ Refresh audit</button><button class="btn primary" id="tvxStudioAuto2d">↓ Annotated 2D DXF</button><button class="btn" id="tvxStudioAuto3d">↓ Annotated 3D DXF</button><button class="btn" id="tvxStudioAutoSvg2d">↓ 2D SVG review</button><button class="btn" id="tvxStudioAutoSvg3d">↓ 3D SVG review</button><button class="btn" id="tvxStudioAutoReport">↓ Review report HTML</button><button class="btn" id="tvxStudioAutoJson">↓ Audit JSON</button><button class="btn" id="tvxStudioAutoRunEligible">RUN AVAILABLE SOLVER WORKFLOW</button></div><small id="tvxStudioAutoRunSummary" class="tvx-auto-foot">Available bounded solver workflow has not been run for this design revision.</small><small class="tvx-auto-foot">Annotations are project-level flags, not spatially verified defects on individual members. Drawings remain concept/review outputs. Unsupported design tasks stay BLOCKED; no rebar, member size, structural force, MEP sizing or foundation capacity is invented.</small>`;bindStudioActions();}
function refreshStudio(reason='automatic'){const api=window.TERRAVEX_ENGINEERING_STUDIO,model=api?.getLatest?.();if(!model){renderStudio({model:null});return null;}const selected=window.TERRAVEX_ACTIVE_CATALOG_DESIGN||null;const fingerprint=JSON.stringify([model.projectTitle,model.buildingUse,model.floors,model.floorHeight,model.shape,model.dimA,model.dimB,model.coverage,model.plotArea,model.footprint,model.gfa,model.height,model.far,model.perimeter,model.layoutStyle,model.latitude,model.longitude,model.autoAssumptions?.source,selected?.id,selected?.name,selected?.components?.map(x=>x.id)||[]]);if(fingerprint===studioFingerprint&&studioAudit&&reason!=='manual')return studioAudit;studioFingerprint=fingerprint;const r=auditModel(model,selected);renderStudio(r);window.dispatchEvent(new CustomEvent('terravex:engineering-audit-updated',{detail:r}));return r;}
function bindStudioActions(){const h=$('tvxStudioAutoReview');if(!h||h.dataset.bound==='1')return;h.dataset.bound='1';h.addEventListener('click',async e=>{const b=e.target.closest('button[id^="tvxStudioAuto"]');if(!b)return;try{if(b.id==='tvxStudioAutoRefresh'){studioFingerprint='';refreshStudio('manual');}else if(b.id==='tvxStudioAuto2d'||b.id==='tvxStudioAuto3d'){const api=window.TERRAVEX_ENGINEERING_STUDIO,m=api?.getLatest?.();if(!m||!studioAudit)throw new Error('No current design audit. Calculate the design first.');const base=b.id.endsWith('2d')?api.buildPlanDxf(m):api.buildDxf(m);download(`TERRAVEX-${b.id.endsWith('2d')?'ANNOTATED-2D-PLAN':'ANNOTATED-3D-MASSING'}-REVIEW-R12.dxf`,appendDxfNotes(base,studioAudit,m,b.id.endsWith('2d')?'2D':'3D'),'application/dxf');}else if(b.id==='tvxStudioAutoSvg2d'||b.id==='tvxStudioAutoSvg3d'){const m=window.TERRAVEX_ENGINEERING_STUDIO?.getLatest?.();if(!m||!studioAudit)throw new Error('No current design audit.');download(b.id.endsWith('2d')?'TERRAVEX-ANNOTATED-2D-REVIEW.svg':'TERRAVEX-ANNOTATED-3D-REVIEW.svg',b.id.endsWith('2d')?build2dSvg(m,studioAudit):build3dSvg(m,studioAudit),'image/svg+xml;charset=utf-8');}else if(b.id==='tvxStudioAutoReport'){if(!studioAudit)throw new Error('No current audit report.');download('TERRAVEX-AUTOMATED-ENGINEERING-REVIEW.html',reportHtml(studioAudit),'text/html;charset=utf-8');}else if(b.id==='tvxStudioAutoJson'){if(!studioAudit)throw new Error('No current audit record.');download('TERRAVEX-AUTOMATED-ENGINEERING-REVIEW.json',JSON.stringify(studioAudit,null,2),'application/json');}else if(b.id==='tvxStudioAutoRunEligible'){const solver=window.TERRAVEX_ENGINEERING_SOLVER_CORE;if(!solver?.runEligibleAnalyses)throw new Error('Shared Solver Core is unavailable.');b.disabled=true;b.textContent='RUNNING…';const result=await solver.runEligibleAnalyses();download('TERRAVEX-AVAILABLE-ANALYSIS-JOBS.json',JSON.stringify(result,null,2),'application/json');b.disabled=false;b.textContent='RUN AVAILABLE SOLVER WORKFLOW';}}catch(err){alert(String(err.message||err));}});h.addEventListener('change',e=>{if(e.target?.id==='tvxStudioAutoRunToggle'){autoRun=!!e.target.checked;savePrefs();}});}
function scheduleStudio(reason){clearTimeout(studioTimer);studioTimer=setTimeout(async()=>{const r=refreshStudio(reason),autoEligible=['design-selected','calculation-complete'].includes(reason);if(autoRun&&autoEligible&&r?.model&&studioFingerprint!==lastAutoRunFingerprint&&!solverRunBusy){const solver=window.TERRAVEX_ENGINEERING_SOLVER_CORE;if(solver?.runEligibleAnalyses){solverRunBusy=true;const out=$('tvxStudioAutoRunSummary');if(out)out.textContent='Running currently available validated / bounded analysis jobs…';try{const result=await solver.runEligibleAnalyses();lastAutoRunFingerprint=studioFingerprint;const summary=`Available bounded workflow: ${result.status||'COMPLETED_WITH_OPEN_ITEMS'} · ${result.itemsSummary?.blockedOrNotRun??0} blocked/not run. Unsupported disciplines remain BLOCKED; open Solver Core for job details.`;if(out)out.textContent=summary;}catch(e){if(out)out.textContent='Solver workflow could not run: '+String(e.message||e);}finally{solverRunBusy=false;}}}},reason==='design-selected'?750:450);}
function renderWorkspace(snap){const host=$('tvxWorkspaceAutoReview');if(!host)return;workspaceLast=snap||window.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.()||{files:[]};const files=workspaceLast.files||[];const rows=DISCIPLINES.map(d=>{const found=files.filter(f=>d.rx.test(f.name||'')||d.id==='structural'&&f.category==='structural'||d.id==='geotech'&&f.category==='geotechnical'||d.id==='survey'&&f.category==='survey'||d.id==='mep'&&f.category==='mep');const parsed=found.filter(f=>f.parsed);return{...d,found,parsed,status:found.length?'EVIDENCE DETECTED · NOT VERIFIED':'MISSING INPUTS'};});const total=rows.reduce((n,r)=>n+r.found.length,0);host.innerHTML=`<div class="tvx-auto-head"><div><div class="eyebrow">ENGINEERING PROJECT WORKSPACE / AUTOMATED DELIVERY TRACKER</div><h3>PROJECT COMPLETION & DISCIPLINE AUTOMATION</h3><p>${esc(workspaceLast.project||'Untitled project')} · ${files.length} uploaded source file(s) · ${new Date().toLocaleTimeString()}</p></div><span class="tvx-auto-status ${files.length?'partial':'blocked'}">${files.length?'SOURCE REVIEW UPDATED':'WAITING FOR UPLOAD'}</span></div><div class="tvx-auto-counts"><div><b>${files.length}</b><small>UPLOADED FILES</small></div><div><b>${total}</b><small>MATCHED EVIDENCE</small></div><div><b>7</b><small>DISCIPLINES TRACKED</small></div><div><b>${rows.filter(r=>!r.found.length).length}</b><small>NO MATCHED SOURCE</small></div></div><div class="tvx-auto-workspace-grid">${rows.map(r=>`<article><b>${r.n} · ${esc(r.title)}</b><span class="tvx-auto-wp-status ${r.found.length?'partial':'blocked'}">${esc(r.status)}</span><small>${r.found.length?esc(r.found.map(f=>f.name).slice(0,3).join(' · ')):'No matched source file'}</small><ul>${r.needs.slice(0,4).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><small>Detected ${r.found.length} file(s) · parsed ${r.parsed.length} · source presence is not design verification.</small></article>`).join('')}</div><div class="tvx-auto-actions"><button class="btn" id="tvxWorkspaceRefresh">↻ Refresh readiness</button><button class="btn primary" id="tvxWorkspaceRunAudit">RUN EXISTING PROJECT AUDIT</button><button class="btn" id="tvxWorkspaceRunSolver">RUN AVAILABLE SOLVER WORKFLOW</button><button class="btn" id="tvxWorkspaceExportReport">↓ Integrated delivery-gap report</button><button class="btn" id="tvxWorkspaceExportJson">↓ Workspace readiness JSON</button></div><small class="tvx-auto-foot">The workspace tracks evidence and required work. A matching filename/file category does not mean the document is technically valid. Source files are not silently modified; analysis outputs remain separate derivatives.</small>`;bindWorkspaceActions();}
function bindWorkspaceActions(){const h=$('tvxWorkspaceAutoReview');if(!h||h.dataset.bound==='1')return;h.dataset.bound='1';h.addEventListener('click',async e=>{const b=e.target.closest('button[id^="tvxWorkspace"]');if(!b)return;try{if(b.id==='tvxWorkspaceRefresh')renderWorkspace();if(b.id==='tvxWorkspaceRunAudit'){const w=window.TERRAVEX_ENGINEERING_WORKSPACE;if(!w?.runAudit)throw new Error('Workspace audit module is unavailable.');w.runAudit();renderWorkspace();}if(b.id==='tvxWorkspaceRunSolver'){const s=window.TERRAVEX_ENGINEERING_SOLVER_CORE;if(!s?.runEligibleAnalyses)throw new Error('Solver Core is unavailable.');b.disabled=true;b.textContent='RUNNING…';const result=await s.runEligibleAnalyses();download('TERRAVEX-WORKSPACE-AVAILABLE-ANALYSES.json',JSON.stringify(result,null,2),'application/json');b.disabled=false;b.textContent='RUN AVAILABLE SOLVER WORKFLOW';}if(b.id==='tvxWorkspaceExportJson'){const s=window.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.()||workspaceLast;download('TERRAVEX-WORKSPACE-ENGINEERING-READINESS.json',JSON.stringify({schema:'TERRAVEX-WORKSPACE-AUTOMATION-74',generatedAt:new Date().toISOString(),project:s?.project||'',sourceFiles:(s?.files||[]).map(f=>({name:f.name,ext:f.ext,category:f.category,status:f.status,hash:f.hash})),disciplines:DISCIPLINES.map(d=>({id:d.id,title:d.title,matchedFiles:(s?.files||[]).filter(f=>d.rx.test(f.name||'')).map(f=>f.name),requiredInputs:d.needs,status:(s?.files||[]).some(f=>d.rx.test(f.name||''))?'EVIDENCE_DETECTED_NOT_VERIFIED':'MISSING_INPUTS'})),releaseStatus:'NOT_FOR_CONSTRUCTION'},null,2),'application/json');}if(b.id==='tvxWorkspaceExportReport'){const s=window.TERRAVEX_ENGINEERING_WORKSPACE?.getDisciplineSnapshot?.()||workspaceLast;const r={model:{projectTitle:s?.project||'Untitled project'},issues:DISCIPLINES.flatMap(d=>{const f=(s?.files||[]).filter(x=>d.rx.test(x.name||''));return[{id:'WP-'+d.id.toUpperCase(),severity:f.length?'WARNING':'BLOCKED',title:d.title,detail:f.length?f.length+' source file(s) detected; technical validity remains unverified.':'No matched source evidence. Required: '+d.needs.join('; '),source:'Workspace upload inventory'}]}),counts:{blocked:DISCIPLINES.filter(d=>!(s?.files||[]).some(f=>d.rx.test(f.name||''))).length,warning:DISCIPLINES.filter(d=>(s?.files||[]).some(f=>d.rx.test(f.name||''))).length,info:0},checks:[],status:'PROJECT_DELIVERY_GAP_REVIEW',createdAt:new Date().toISOString(),classification:'UPLOAD EVIDENCE AND REMAINING WORK TRACKER · NOT A CONSTRUCTION CERTIFICATE'};download('TERRAVEX-INTEGRATED-ENGINEERING-DELIVERY-GAP-REPORT.html',reportHtml(r),'text/html;charset=utf-8');}}catch(err){alert(String(err.message||err));}});}
function init(){loadPrefs();const studio=$('tvxStudioAutoReview');if(studio){document.addEventListener('change',e=>{if(e.target?.closest('#page-engineering'))scheduleStudio('input-change');},true);document.addEventListener('input',e=>{if(e.target?.closest('#page-engineering'))scheduleStudio('input-change');},true);$('engCalculate')?.addEventListener('click',()=>scheduleStudio('calculation-complete'),true);$('tvxPdfCatalogGeneratePack')?.addEventListener('click',()=>scheduleStudio('design-selected'),true);window.addEventListener('terravex:design-catalog-selected',()=>scheduleStudio('design-selected'));const out=$('tvxPdfCatalogOutputs');if(out&&window.MutationObserver){const mo=new MutationObserver(()=>{if(!out.hidden&&out.textContent.trim())scheduleStudio('design-selected');});mo.observe(out,{childList:true,subtree:true,characterData:true});}setTimeout(()=>scheduleStudio('input-change'),900);}
 const workspace=$('tvxWorkspaceAutoReview');if(workspace){renderWorkspace();window.addEventListener('tvx:engineering-workspace-updated',e=>{clearTimeout(workspaceTimer);workspaceTimer=setTimeout(()=>renderWorkspace(e.detail),120);});$('tvxEpwRunAudit')?.addEventListener('click',()=>setTimeout(()=>renderWorkspace(),250));}
}
window.TERRAVEX_ENGINEERING_AUTOMATION={version:VERSION,auditModel,appendDxfNotes,build2dSvg,build3dSvg,reportHtml,refreshStudio,renderWorkspace,getStudioAudit:()=>studioAudit,getWorkspaceSnapshot:()=>workspaceLast,runStudioNow:()=>{studioFingerprint='';return refreshStudio('manual')},getDisciplineDefinitions:()=>DISCIPLINES.map(d=>({id:d.id,title:d.title,needs:d.needs.slice()}))};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
