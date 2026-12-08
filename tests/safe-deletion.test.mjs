import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html=fs.readFileSync(new URL('../config.html',import.meta.url),'utf8');
for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
const start=html.indexOf('const usagePanel=');
const source=html.slice(start,html.indexOf('const summary=document.createElement',start));
function element(tag){return {tagName:tag?.toUpperCase(),children:[],dataset:{},append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},setAttribute(){},removeAttribute(){},addEventListener(type,fn){this.listeners??={};this.listeners[type]=fn},remove(){this.removed=true},focus(){},showModal(){this.open=true},close(){this.open=false;this.listeners?.close?.()},querySelectorAll(){return []},textContent:''};}
function text(node){return [node.textContent,...node.children.flatMap(text)].join(' ')}
async function tickUntil(predicate){for(let i=0;i<100&&!predicate();i++)await Promise.resolve();assert.ok(predicate(),'Expected asynchronous state was not reached');}

async function run({items=[],cancel=false,complete=true,race=false,offline=false,slow=false}={}){
 const requests=[],messages=[];let loads=0,flushes=0,dialog,resolveUsage;
 const del=element(),save=element(),itemsContainer=element();
 const context={del,save,row:element(),item:{id:'document-id',name:'Řád.pdf'},document:{createElement:element,body:{append(node){dialog=node}}},editor:{async flush(){flushes++}},documentEditors:new Map([['document-id',{}]]),openDocumentEditors:new Set(),encodeURIComponent,AbortController,
  $:()=>itemsContainer,refreshDocumentCatalogPreview:()=>loads++,captureDocumentDeleteContext:()=>()=>{},
  status:message=>messages.push(message),documentDeleteRequest:async(path,options={})=>{requests.push({path,options});if(offline)throw Error('Kontrola není dostupná.');if(options.method==='DELETE'){
   assert.deepEqual(JSON.parse(options.body),{confirm:'document-id',expectedRevision:'revision',force:items.length>0,expectedUsageRevision:'usage-revision'});
   if(race){const error=Error('Použití souboru se změnilo.');error.detail={code:'usage_changed',items:[{app:'kiosk',name:'Nové použití'}]};throw error;}return {ok:true};
  }
  if(slow)await new Promise((resolve,reject)=>{resolveUsage=resolve;options.signal.addEventListener('abort',()=>reject(Error('Požadavek zrušen.')),{once:true});});
  return {id:'document-id',complete,canDelete:!items.length,items,name:'Řád.pdf',revision:'revision',usageRevision:'usage-revision'};}
 };
 vm.runInNewContext(source,context);
 const pending=del.onclick();
 assert.ok(dialog?.open,'Dialog must open in the click task');
 const actions=dialog.children.at(-1),cancelButton=actions.children[0],removeButton=actions.children[1];
 assert.equal(removeButton.disabled,true,'Delete must stay disabled until usage is verified');
 assert.match(text(dialog),/Soubor zmizí z veřejného výstupu Dokumentů. Kontroluji použití/);
 if(slow){await tickUntil(()=>!!resolveUsage);cancelButton.onclick();resolveUsage();await pending;assert.equal(requests.length,1);assert.equal(dialog.removed,true);}
 else{
  await tickUntil(()=>requests.length>0&&(!complete||offline||!removeButton.disabled));
  if(complete&&!offline){
   assert.match(text(dialog),items.length?/Soubor se používá/:/Soubor zmizí/);
   if(items.length){
    const usageDetails=dialog.children[2].children[0];
    assert.equal(usageDetails.tagName,'DETAILS');
    assert.equal(usageDetails.open,undefined,'Usage details must start collapsed');
    assert.match(text(usageDetails.children[0]),/Nalezená místa použití \(1\)/);
   }
   if(cancel)cancelButton.onclick();else removeButton.onclick();
  }
  await pending;
  if(!complete||offline||race){assert.equal(removeButton.disabled,true);assert.equal(dialog.open,true);cancelButton.onclick();}
 }
 assert.equal(del.disabled,false);assert.equal(save.disabled,false);assert.equal(flushes,1);
 return {requests,dialog,text:vm.runInNewContext('usagePanel',context).children.map(text).join(' '),messages,loads};
}

let r=await run({items:[{app:'kiosk',name:'Hala',location:'Řády'}]});
assert.equal(r.requests.length,2);assert.equal(r.loads,1);
assert.match(text(r.dialog),/Hala/);assert.doesNotMatch(text(r.dialog),/Podrobnosti vazeb/);
r=await run({complete:false});assert.equal(r.requests.length,1);assert.equal(r.loads,0);
r=await run({cancel:true});assert.equal(r.requests.length,1);assert.equal(r.loads,0);
r=await run();assert.equal(r.requests.length,2);assert.equal(r.loads,1);
r=await run({race:true});assert.equal(r.loads,0);assert.match(r.messages.join(' '),/Použití souboru se změnilo/);assert.match(r.text,/Nové použití/);
r=await run({offline:true});assert.equal(r.requests.length,1);assert.match(text(r.dialog),/Kontrola není dostupná/);
r=await run({slow:true});assert.equal(r.requests.length,1);
console.log('Deletion dialog opens immediately and enables deletion only after usage verification.');
