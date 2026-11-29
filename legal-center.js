/* TERRAVEX APEX Legal & Privacy Center v72.
 * Stores only a local acknowledgement marker; it is not a server-side signature or identity proof.
 */
(()=>{'use strict';
const KEY='terravex.legal.acknowledgement.v1';
const VERSION='1.0-draft';
const $=id=>document.getElementById(id);
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&v.version===VERSION?v:null;}catch{return null;}}
function status(text,ack=false){const n=$('tvxLegalAckStatus');if(!n)return;n.textContent=text;n.classList.toggle('ack',!!ack);}
function render(){const x=read();if(x){status('Acknowledged locally on this browser: '+new Date(x.acknowledgedAt).toLocaleString()+'. This record is not transmitted to TERRAVEX and is not an identity-verified legal signature.',true);}else status('No local acknowledgement is saved on this browser. You can review the documents and optionally record an acknowledgement.');}
function acknowledge(){const record={version:VERSION,policyBundle:'TERRAVEX-LEGAL-1.0-DRAFT',acknowledgedAt:new Date().toISOString(),scope:'LOCAL_BROWSER_ONLY_NOT_SERVER_VERIFIED'};try{localStorage.setItem(KEY,JSON.stringify(record));render();}catch{status('Browser storage is unavailable. No acknowledgement was saved.');}}
function clear(){try{localStorage.removeItem(KEY);render();}catch{status('Could not clear the local acknowledgement in this browser.');}}
function init(){if(!$('page-legal'))return;$('tvxLegalAcknowledge')?.addEventListener('click',acknowledge);$('tvxLegalClearAck')?.addEventListener('click',clear);$('tvxLegalPrint')?.addEventListener('click',()=>window.print());render();}
window.TERRAVEX_LEGAL_CENTER={version:VERSION,getAcknowledgement:read,clearAcknowledgement:clear};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
