/* TERRAVEX APEX v108 · Pile Site Intelligence
 * User-controlled geolocation, NASA GIBS surface imagery, USGS earthquake event context,
 * and a configurable project instrument gateway. No raw satellite signal access or auto pile sizing.
 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = {
    enabled:false,
    location:{enabled:false,source:null,latitude:null,longitude:null,accuracyM:null,updatedAt:null,status:'OFF'},
    satellite:{enabled:false,status:'OFF',provider:'NASA GIBS',layer:'MODIS_Terra_CorrectedReflectance_TrueColor',date:null,url:null,error:null},
    seismic:{enabled:false,status:'OFF',provider:'USGS FDSN Event Web Service',events:[],radiusKm:250,lookbackDays:30,fetchedAt:null,error:null},
    sensors:{enabled:false,status:'NOT_CONNECTED',endpointConfigured:false,stationId:null,timestamp:null,measurements:{},lastConnectedAt:null,error:null}
  };
  let geoWatchId = null;
  let sensorToken = '';
  let sensorAbort = null;
  let seismicAbort = null;
  let seismicRequestId = 0;

  const safe = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (n, d=3) => Number.isFinite(Number(n)) ? Number(n).toLocaleString(undefined,{maximumFractionDigits:d}) : '—';
  function setText(id, text) { const el=$(id); if(el) el.textContent=String(text); }
  function setBadge(id, text, tone='idle') { const el=$(id); if(!el)return; el.textContent=text; el.dataset.tone=tone; }
  function enabledControls(on) {
    ['tvxPileLocationRefresh','tvxPileLocationClear','tvxPileManualLat','tvxPileManualLon','tvxPileManualApply'].forEach(id=>{const el=$(id);if(el)el.disabled=!on;});
    const hasSite=on && Number.isFinite(state.location.latitude) && Number.isFinite(state.location.longitude);
    ['tvxPileSatelliteToggle','tvxPileSeismicToggle'].forEach(id=>{const el=$(id);if(el)el.disabled=!hasSite;});
    ['tvxPileSatelliteRefresh','tvxPileSeismicRefresh','tvxPileQuakeRadius','tvxPileQuakeDays'].forEach(id=>{const el=$(id);if(el)el.disabled=!hasSite || (id==='tvxPileSatelliteRefresh'&&!state.satellite.enabled) || (id==='tvxPileSeismicRefresh'&&!state.seismic.enabled);});
    const sensorsOn=on && !!$('tvxPileSensorsToggle')?.checked;
    ['tvxPileSensorEndpoint','tvxPileSensorToken','tvxPileSensorConnect','tvxPileSensorClear'].forEach(id=>{const el=$(id);if(el)el.disabled=!sensorsOn;});
  }
  function getContext() {
    const m=state.sensors.measurements||{},events=state.seismic.events||[],observations=[];
    if(events.length)observations.push(`${events.length} regional earthquake catalogue event(s) returned within ${state.seismic.radiusKm} km / ${state.seismic.lookbackDays} days; not a site-specific seismic demand.`);
    if(['Accelerometer X (m/s²)','Accelerometer Y (m/s²)','Accelerometer Z (m/s²)'].some(k=>Number.isFinite(Number(m[k]))))observations.push('On-site accelerometer channel snapshot available. A calibrated time history, orientation, sampling rate, filtering and reference correction are needed before deriving PGA / response spectra.');
    if(Number.isFinite(Number(m['Pore pressure (kPa)'])))observations.push('Pore-pressure observation available; interpret against installation stage, hydrostatic baseline, excess pore pressure dissipation and project thresholds.');
    if(Number.isFinite(Number(m['Groundwater depth (m)'])))observations.push('Groundwater-depth observation available; confirm surveyed datum, sensor datum, seasonal range and piezometric conditions.');
    if(Number.isFinite(Number(m['Inclinometer displacement (mm)'])))observations.push('Inclinometer displacement observation available; compare with baseline profiles, depth intervals, casing orientation and approved movement triggers.');
    if(Number.isFinite(Number(m['Pile-head settlement (mm)']))||Number.isFinite(Number(m['Pile strain (με)']))||Number.isFinite(Number(m['Pile load (kN)'])))observations.push('Pile response instrumentation available; settlement / strain / load must be checked against verified baseline, calibration, load stage and engineer-approved service / limit criteria.');
    if(!observations.length)observations.push('No current site observation has been received. Complete the geotechnical investigation and connect verified monitoring sources where applicable.');
    return {
      schemaVersion:'terravex-pile-site-intelligence.v108',capturedAt:new Date().toISOString(),enabled:state.enabled,
      location:{...state.location,rawSatelliteCountAvailable:false,engineeringSurveyStatus:state.location.source==='MANUAL_SITE_COORDINATES'?'MANUAL_COORDINATE_NOT_SURVEYED':'DEVICE_LOCATION_NOT_A_BOUNDARY_SURVEY'},
      satellite:{...state.satellite,interpretation:'SURFACE_IMAGERY_CONTEXT_ONLY_NOT_SUBSURFACE_GEOTECHNICAL_DATA'},
      regionalSeismic:{...state.seismic,interpretation:'REGIONAL_EVENT_CATALOGUE_NOT_SITE_ACCELEROGRAM_OR_DESIGN_RESPONSE_SPECTRUM'},
      groundSensors:{...state.sensors,tokenIncluded:false,interpretation:'OBSERVED_INSTRUMENT_READINGS_ONLY_NOT_PILE_CAPACITY_OR_DESIGN_APPROVAL'},
      engineeringObservations:observations,
      pileDesignDetermination:{pileCount:'NOT_DERIVED_FROM_LOCATION_OR_REMOTE_SENSING',pileLength:'NOT_DERIVED_FROM_LOCATION_OR_REMOTE_SENSING',allowableCapacity:'REQUIRES_VERIFIED_GEOTECHNICAL_DESIGN_AND_TESTING',requiredInputs:['Borehole logs / stratigraphy','SPT and/or CPT profiles with interpreted design parameters','Groundwater / piezometric conditions and seasonal variation','Laboratory soil/rock properties and settlement criteria','Complete ULS/SLS support reactions including axial, moments, shear, tension and load combinations','Single-pile compression / tension / lateral test evidence where required','Applicable seismic hazard parameters and liquefaction / lateral spreading assessment']}
    };
  }
  function emit() {
    const context=getContext();
    root.TERRAVEX_ACTIVE_PILE_SITE_CONTEXT=context;
    try { root.dispatchEvent(new CustomEvent('terravex:pile-site-intelligence-updated',{detail:context})); } catch (_) {}
    const active = state.enabled ? `ON · ${state.location.latitude==null?'LOCATION PENDING':'SITE '+fmt(state.location.latitude,5)+', '+fmt(state.location.longitude,5)} · ${state.satellite.status} · ${state.seismic.status} · ${state.sensors.status}` : 'OFF · No location or external site data is being collected.';
    setText('tvxPileSiteIntelSummary',active);
  }
  function haversineKm(lat1,lon1,lat2,lon2){const R=6371,toRad=x=>x*Math.PI/180,dLat=toRad(lat2-lat1),dLon=toRad(lon2-lon1),a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(a));}
  function renderLocation() {
    if(state.location.latitude==null){setText('tvxPileLocationReadout',state.enabled?'Waiting for location permission / coordinate acquisition.':'No site coordinates acquired.');setBadge('tvxPileLocationBadge',state.enabled?'WAITING':'OFF',state.enabled?'warn':'idle');}
    else {setText('tvxPileLocationReadout',`${state.location.latitude.toFixed(6)}, ${state.location.longitude.toFixed(6)} · ${state.location.source==='DEVICE_GEOLOCATION'?'device location':'manual project coordinates'}${state.location.accuracyM!=null?' · ±'+fmt(state.location.accuracyM,0)+' m':''} · ${new Date(state.location.updatedAt).toLocaleTimeString()}`);setBadge('tvxPileLocationBadge',state.location.source==='DEVICE_GEOLOCATION'?'GNSS / OS FIX':'MANUAL SITE','good');}
    enabledControls(state.enabled); emit();
  }
  function acceptPosition(position) {
    const c=position.coords, lat=Number(c.latitude), lon=Number(c.longitude);
    const previous=state.location;
    const materiallyMoved=previous.latitude==null || haversineKm(previous.latitude,previous.longitude,lat,lon)>=1;
    state.location={enabled:true,source:'DEVICE_GEOLOCATION',latitude:lat,longitude:lon,accuracyM:Number.isFinite(c.accuracy)?Number(c.accuracy):null,updatedAt:new Date(position.timestamp||Date.now()).toISOString(),status:'POSITION_AVAILABLE'};
    renderLocation();
    // GPS watch updates may arrive frequently; do not trigger repeated remote requests
    // unless the site has moved materially or the source has not yet loaded.
    if(state.satellite.enabled && (materiallyMoved || !state.satellite.url)) loadSatellite();
    if(state.seismic.enabled && (materiallyMoved || !state.seismic.fetchedAt)) loadSeismic();
  }
  function locationError(error) {
    const messages={1:'Location permission denied. Allow location access in browser settings or use surveyed manual coordinates.',2:'Device location is unavailable. Check the device location service or enter surveyed site coordinates.',3:'Location request timed out. Retry or enter surveyed site coordinates.'};
    state.location={enabled:true,source:null,latitude:null,longitude:null,accuracyM:null,updatedAt:null,status:'UNAVAILABLE'};
    setText('tvxPileLocationReadout',messages[error?.code]||'Location unavailable.');setBadge('tvxPileLocationBadge','UNAVAILABLE','warn');enabledControls(state.enabled);emit();
  }
  function startLocation() {
    if(!root.isSecureContext){locationError({code:2});setText('tvxPileLocationReadout','Secure HTTPS origin required for browser location access.');return;}
    if(!root.navigator?.geolocation){locationError({code:2});return;}
    if(geoWatchId!==null) root.navigator.geolocation.clearWatch(geoWatchId);
    setText('tvxPileLocationReadout','Requesting browser location permission. Location remains active until switched OFF.');
    setBadge('tvxPileLocationBadge','REQUESTING','warn');
    geoWatchId=root.navigator.geolocation.watchPosition(acceptPosition,locationError,{enableHighAccuracy:true,maximumAge:60000,timeout:20000});
  }
  function stopLocation(clear=true) {
    if(geoWatchId!==null && root.navigator?.geolocation){root.navigator.geolocation.clearWatch(geoWatchId);geoWatchId=null;}
    if(seismicAbort){seismicAbort.abort();seismicAbort=null;} seismicRequestId++;
    if(clear){state.location={enabled:false,source:null,latitude:null,longitude:null,accuracyM:null,updatedAt:null,status:'OFF'};state.satellite={...state.satellite,enabled:false,status:'OFF',url:null,error:null};state.seismic={...state.seismic,enabled:false,status:'OFF',events:[],error:null};state.sensors={...state.sensors,enabled:false,status:'NOT_CONNECTED',measurements:{},error:null};sensorToken='';if($('tvxPileSensorToken'))$('tvxPileSensorToken').value='';if(sensorAbort){sensorAbort.abort();sensorAbort=null;}['tvxPileSatelliteToggle','tvxPileSeismicToggle','tvxPileSensorsToggle'].forEach(id=>{const el=$(id);if(el)el.checked=false;});const img=$('tvxPileSatelliteImage');if(img){img.hidden=true;img.removeAttribute('src');} $('tvxPileSatellitePreview')?.classList.remove('has-image');setText('tvxPileSatellitePreview','Satellite imagery is off. Turn on Location System and enable this source to load a site-centred image.');setText('tvxPileSeismicFeed','No regional events requested.');setText('tvxPileSensorFeed','No field sensor gateway configured.');setBadge('tvxPileSatelliteBadge','OFF');setBadge('tvxPileSeismicBadge','OFF');setBadge('tvxPileSensorsBadge','NOT CONNECTED');}
    setText('tvxPileLocationSystemState',state.enabled?'ON':'OFF');setBadge('tvxPileLocationBadge',state.enabled?'WAITING':'OFF',state.enabled?'warn':'idle');enabledControls(state.enabled);renderLocation();
  }
  function setManualLocation() {
    const rawLat=String($('tvxPileManualLat')?.value??'').trim(),rawLon=String($('tvxPileManualLon')?.value??'').trim();
    const lat=Number(rawLat),lon=Number(rawLon);
    if(!rawLat||!rawLon||!Number.isFinite(lat)||lat < -90||lat>90||!Number.isFinite(lon)||lon < -180||lon>180){setText('tvxPileLocationReadout','Enter both latitude (−90 to 90) and longitude (−180 to 180). Blank fields are not treated as 0°.');setBadge('tvxPileLocationBadge','INVALID','warn');return;}
    if(geoWatchId!==null&&root.navigator?.geolocation){root.navigator.geolocation.clearWatch(geoWatchId);geoWatchId=null;}
    state.location={enabled:true,source:'MANUAL_SITE_COORDINATES',latitude:lat,longitude:lon,accuracyM:null,updatedAt:new Date().toISOString(),status:'MANUAL_COORDINATES'};
    renderLocation(); if(state.satellite.enabled)loadSatellite(); if(state.seismic.enabled)loadSeismic();
  }
  function wmsUrl(){
    const lat=state.location.latitude,lon=state.location.longitude,span=.08;
    const west=Math.max(-180,lon-span),east=Math.min(180,lon+span),south=Math.max(-90,lat-span),north=Math.min(90,lat+span);
    const day=new Date(Date.now()-86400000).toISOString().slice(0,10);
    const q=new URLSearchParams({SERVICE:'WMS',REQUEST:'GetMap',VERSION:'1.1.1',LAYERS:state.satellite.layer,STYLES:'',FORMAT:'image/jpeg',SRS:'EPSG:4326',BBOX:[west,south,east,north].join(','),WIDTH:'960',HEIGHT:'560',TIME:day});
    state.satellite.date=day; state.satellite.url='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?'+q.toString(); return state.satellite.url;
  }
  function loadSatellite(){
    if(!state.enabled||!state.satellite.enabled||state.location.latitude==null){state.satellite.status='WAITING_FOR_LOCATION';setBadge('tvxPileSatelliteBadge','WAITING','warn');emit();return;}
    const img=$('tvxPileSatelliteImage'),host=$('tvxPileSatellitePreview');if(!img||!host)return;
    state.satellite.status='LOADING';state.satellite.error=null;setBadge('tvxPileSatelliteBadge','LOADING','warn');
    const url=wmsUrl();img.onload=()=>{if(!state.enabled||!state.satellite.enabled||state.satellite.url!==url)return;img.hidden=false;host.classList.add('has-image');state.satellite.status='CONNECTED';state.satellite.error=null;setBadge('tvxPileSatelliteBadge','CONNECTED','good');emit();};
    img.onerror=()=>{if(!state.enabled||!state.satellite.enabled||state.satellite.url!==url)return;img.hidden=true;state.satellite.status='UNAVAILABLE';state.satellite.error='NASA GIBS image request failed or the selected date/layer is unavailable.';setBadge('tvxPileSatelliteBadge','UNAVAILABLE','warn');setText('tvxPileSatellitePreview','NASA GIBS imagery could not be loaded. Check connectivity, CORS / browser image access and provider availability.');emit();};
    img.src=url;
  }
  function loadSeismic(){
    if(!state.enabled||!state.seismic.enabled||state.location.latitude==null){state.seismic.status='WAITING_FOR_LOCATION';setBadge('tvxPileSeismicBadge','WAITING','warn');emit();return;}
    const radius=Number($('tvxPileQuakeRadius')?.value||250),days=Number($('tvxPileQuakeDays')?.value||30);
    if(!Number.isFinite(radius)||radius<25||radius>2000){setText('tvxPileSeismicFeed','Search radius must be between 25 and 2,000 km.');return;}
    if(!Number.isFinite(days)||![30,90,365].includes(days)){setText('tvxPileSeismicFeed','Choose a supported look-back window: 30, 90 or 365 days.');return;}
    if(seismicAbort)seismicAbort.abort();
    const requestId=++seismicRequestId,siteLat=state.location.latitude,siteLon=state.location.longitude;
    state.seismic.radiusKm=radius;state.seismic.lookbackDays=days;state.seismic.status='FETCHING';setBadge('tvxPileSeismicBadge','FETCHING','warn');setText('tvxPileSeismicFeed','Querying USGS earthquake catalogue for events around the selected site…');
    const now=Date.now(),start=new Date(now-days*86400000),end=new Date(now);
    const q=new URLSearchParams({format:'geojson',starttime:start.toISOString(),endtime:end.toISOString(),latitude:String(siteLat),longitude:String(siteLon),maxradiuskm:String(radius),minmagnitude:'2.5',orderby:'time',limit:'50'});
    const controller=new AbortController();seismicAbort=controller;const timer=setTimeout(()=>controller.abort(),15000);
    fetch('https://earthquake.usgs.gov/fdsnws/event/1/query?'+q.toString(),{headers:{Accept:'application/geo+json,application/json'},signal:controller.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('USGS HTTP '+r.status);return r.json();}).then(data=>{
      if(requestId!==seismicRequestId||!state.enabled||!state.seismic.enabled||state.location.latitude!==siteLat||state.location.longitude!==siteLon)return;
      state.seismic.events=(data.features||[]).map(f=>{const c=f.geometry?.coordinates||[],p=f.properties||{};return {id:f.id||p.code||'',magnitude:Number(p.mag),place:String(p.place||'Unnamed event'),time:p.time?new Date(p.time).toISOString():null,depthKm:Number(c[2]),distanceKm:c.length>=2?haversineKm(siteLat,siteLon,Number(c[1]),Number(c[0])):null,url:(()=>{try{const u=new URL(p.url||'');return u.protocol==='https:'?u.href:null}catch(_){return null}})()};}).filter(e=>Number.isFinite(e.magnitude)).sort((a,b)=>(a.distanceKm??Infinity)-(b.distanceKm??Infinity));
      state.seismic.status='CONNECTED';state.seismic.error=null;state.seismic.fetchedAt=new Date().toISOString();
      const list=state.seismic.events.slice(0,6);$('tvxPileSeismicFeed').innerHTML=`<b>${state.seismic.events.length} events returned · M≥2.5 · ${radius} km · ${days} days</b>`+(list.length?'<ol>'+list.map(e=>`<li><strong>M ${fmt(e.magnitude,1)}</strong> · ${safe(e.place)}<small>${e.distanceKm==null?'Distance unavailable':fmt(e.distanceKm,0)+' km from selected coordinates'} · depth ${fmt(e.depthKm,1)} km · ${e.time?new Date(e.time).toLocaleString():'time unavailable'}${e.url?' · <a href="'+safe(e.url)+'" target="_blank" rel="noopener noreferrer">USGS record</a>':''}</small></li>`).join('')+'</ol>':'<p>No matching events were returned for this radius and time window.');
      setBadge('tvxPileSeismicBadge','CONNECTED','good');emit();
    }).catch(e=>{if(requestId!==seismicRequestId||e?.name==='AbortError')return;state.seismic.status='UNAVAILABLE';state.seismic.error=String(e.message||e);state.seismic.events=[];setBadge('tvxPileSeismicBadge','UNAVAILABLE','warn');setText('tvxPileSeismicFeed','USGS query unavailable: '+state.seismic.error+' (network / CORS / timeout).');emit();}).finally(()=>{clearTimeout(timer);if(requestId===seismicRequestId)seismicAbort=null;});
  }
  const SENSOR_FIELDS=[
    ['Accelerometer X (m/s²)',s=>s.accelerometer?.x??s.accelerometerX??s.accelX],
    ['Accelerometer Y (m/s²)',s=>s.accelerometer?.y??s.accelerometerY??s.accelY],
    ['Accelerometer Z (m/s²)',s=>s.accelerometer?.z??s.accelerometerZ??s.accelZ],
    ['Pore pressure (kPa)',s=>s.porePressureKPa],['Groundwater depth (m)',s=>s.groundwaterDepthM],
    ['Inclinometer displacement (mm)',s=>s.inclinometerDisplacementMm],['Pile-head settlement (mm)',s=>s.pileHeadSettlementMm],
    ['Pile strain (με)',s=>s.pileStrainMicrostrain],['Pile load (kN)',s=>s.pileLoadKN]
  ];
  function displaySensorData(record){
    const sensors=record.sensors||record.measurements||record.readings||{};
    const rows=SENSOR_FIELDS.map(([label,get])=>{let value;try{value=get(sensors)}catch(_){}if(value==null||!Number.isFinite(Number(value)))return null;return {label,value:Number(value)};}).filter(Boolean);
    if(!rows.length)throw new Error('No supported numeric sensor fields found in JSON payload.');
    const stamp=record.timestamp||record.time||record.recordedAt||new Date().toISOString(),date=new Date(stamp);if(!Number.isFinite(date.getTime()))throw new Error('Sensor payload timestamp is invalid.');
    const ageMin=(Date.now()-date.getTime())/60000,stale=ageMin>15;
    state.sensors={enabled:true,status:stale?'CONNECTED · STALE':'CONNECTED · FRESH',endpointConfigured:true,stationId:String(record.stationId||record.station||record.id||'UNNAMED STATION'),timestamp:date.toISOString(),measurements:Object.fromEntries(rows.map(x=>[x.label,x.value])),lastConnectedAt:new Date().toISOString(),error:null};
    $('tvxPileSensorFeed').innerHTML=`<b>${safe(state.sensors.stationId)} · ${stale?'DATA OLDER THAN 15 MIN':'LATEST DATA'}</b><small>Observed ${safe(date.toLocaleString())} · age ${fmt(ageMin,1)} min</small><ul>${rows.map(x=>`<li>${safe(x.label)}: <strong>${fmt(x.value,3)}</strong></li>`).join('')}</ul><p>Readings are displayed as received. No project alert thresholds, allowable values or pile capacity are assumed.</p>`;
    setBadge('tvxPileSensorsBadge',stale?'CONNECTED · STALE':'CONNECTED','good');emit();
  }
  async function connectSensors(){
    if(!state.enabled||!$('tvxPileSensorsToggle')?.checked)return;
    const url=String($('tvxPileSensorEndpoint')?.value||'').trim();if(!url){setText('tvxPileSensorFeed','Enter the project sensor gateway HTTPS URL.');return;}
    let parsed;try{parsed=new URL(url);}catch(_){setText('tvxPileSensorFeed','Invalid sensor endpoint URL.');return;}
    if(parsed.protocol!=='https:'&&parsed.hostname!=='localhost'&&parsed.hostname!=='127.0.0.1'){setText('tvxPileSensorFeed','HTTPS is required except for localhost during development.');return;}
    sensorToken=String($('tvxPileSensorToken')?.value||'');if(sensorAbort)sensorAbort.abort();sensorAbort=new AbortController();
    setBadge('tvxPileSensorsBadge','CONNECTING','warn');setText('tvxPileSensorFeed','Connecting to the configured ground-instrument gateway…');
    const timer=setTimeout(()=>sensorAbort?.abort(),12000);
    try{const headers={Accept:'application/json'};if(sensorToken)headers.Authorization='Bearer '+sensorToken;const response=await fetch(url,{method:'GET',headers,signal:sensorAbort.signal,cache:'no-store'});if(!response.ok)throw new Error('Gateway HTTP '+response.status);const payload=await response.json();const record=payload.latest||payload.data||payload;displaySensorData(record);}
    catch(e){state.sensors={...state.sensors,status:'UNAVAILABLE',error:String(e.message||e)};setBadge('tvxPileSensorsBadge','UNAVAILABLE','warn');setText('tvxPileSensorFeed','Gateway not connected: '+state.sensors.error+'. Verify endpoint, HTTPS, access token and CORS policy.');emit();}
    finally{clearTimeout(timer);sensorAbort=null;}
  }
  function clearSensorData(){sensorToken='';if($('tvxPileSensorToken'))$('tvxPileSensorToken').value='';state.sensors={enabled:!!$('tvxPileSensorsToggle')?.checked,status:'NOT_CONNECTED',endpointConfigured:!!$('tvxPileSensorEndpoint')?.value,stationId:null,timestamp:null,measurements:{},lastConnectedAt:null,error:null};setBadge('tvxPileSensorsBadge','NOT CONNECTED');setText('tvxPileSensorFeed','Sensor readings and session token cleared.');emit();}
  function bind(){
    const master=$('tvxPileLocationSystemToggle');if(!master)return;
    master.addEventListener('change',()=>{state.enabled=master.checked;setText('tvxPileLocationSystemState',state.enabled?'ON':'OFF');if(state.enabled){setBadge('tvxPileLocationBadge','REQUESTING','warn');startLocation();enabledControls(true);setText('tvxPileSiteIntelSummary','ON · Waiting for device location. You can also enter surveyed project coordinates manually.');emit();}else{stopLocation(true);}});
    $('tvxPileLocationRefresh')?.addEventListener('click',()=>{if(state.enabled)startLocation();});
    $('tvxPileLocationClear')?.addEventListener('click',()=>{if(geoWatchId!==null&&root.navigator?.geolocation){root.navigator.geolocation.clearWatch(geoWatchId);geoWatchId=null;}if(seismicAbort){seismicAbort.abort();seismicAbort=null;}seismicRequestId++;state.location={enabled:true,source:null,latitude:null,longitude:null,accuracyM:null,updatedAt:null,status:'CLEARED'};state.satellite.enabled=false;state.seismic.enabled=false;['tvxPileSatelliteToggle','tvxPileSeismicToggle'].forEach(id=>{const el=$(id);if(el)el.checked=false;});const img=$('tvxPileSatelliteImage');if(img){img.hidden=true;img.removeAttribute('src');}setText('tvxPileSeismicFeed','Location cleared; regional query stopped.');setText('tvxPileSatellitePreview','No site coordinates. Acquire or enter project coordinates first.');renderLocation();});
    $('tvxPileManualApply')?.addEventListener('click',setManualLocation);
    $('tvxPileSatelliteToggle')?.addEventListener('change',e=>{state.satellite.enabled=e.target.checked;if(state.satellite.enabled)loadSatellite();else{state.satellite.status='OFF';state.satellite.url=null;const img=$('tvxPileSatelliteImage');if(img){img.hidden=true;img.removeAttribute('src');} $('tvxPileSatellitePreview')?.classList.remove('has-image');setText('tvxPileSatellitePreview','Satellite imagery disabled.');setBadge('tvxPileSatelliteBadge','OFF');emit();}});
    $('tvxPileSatelliteRefresh')?.addEventListener('click',loadSatellite);
    $('tvxPileSeismicToggle')?.addEventListener('change',e=>{state.seismic.enabled=e.target.checked;if(state.seismic.enabled)loadSeismic();else{if(seismicAbort){seismicAbort.abort();seismicAbort=null;}seismicRequestId++;state.seismic.status='OFF';state.seismic.events=[];state.seismic.fetchedAt=null;setText('tvxPileSeismicFeed','Regional earthquake query disabled.');setBadge('tvxPileSeismicBadge','OFF');emit();}});
    $('tvxPileSeismicRefresh')?.addEventListener('click',loadSeismic);
    ['tvxPileQuakeRadius','tvxPileQuakeDays'].forEach(id=>$(id)?.addEventListener('change',()=>{if(state.seismic.enabled)loadSeismic();}));
    $('tvxPileSensorsToggle')?.addEventListener('change',e=>{state.sensors.enabled=e.target.checked;enabledControls(state.enabled);if(!e.target.checked)clearSensorData();else{setBadge('tvxPileSensorsBadge','READY','warn');setText('tvxPileSensorFeed','Enter a project gateway URL and connect. A physical ground-sensor network is not auto-discovered.');emit();}});
    $('tvxPileSensorConnect')?.addEventListener('click',connectSensors);$('tvxPileSensorClear')?.addEventListener('click',clearSensorData);
    enabledControls(false);emit();
  }
  const api={version:'v108.0.0',getContext,enable:()=>{const el=$('tvxPileLocationSystemToggle');if(el){el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));}},disable:()=>{const el=$('tvxPileLocationSystemToggle');if(el){el.checked=false;el.dispatchEvent(new Event('change',{bubbles:true}));}},refreshLocation:startLocation,refreshSatellite:loadSatellite,refreshSeismic:loadSeismic,connectSensors};
  root.TERRAVEX_PILE_SITE_INTELLIGENCE_V108=api;
  if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();}
})(typeof window!=='undefined'?window:globalThis);
