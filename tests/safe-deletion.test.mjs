import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../config.html',import.meta.url),'utf8');
for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
const start=html.indexOf('const usagePanel=');
const source=html.slice(start,html.indexOf('const summary=document.createElement',start));
function element(){return {children:[],dataset:{},append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},setAttribute(){},removeAttribute(){},addEventListener(){},remove(){},focus(){},showModal(){this.open=true},close(){this.open=false},querySelectorAll(){return []},textContent:''};}
function text(node){return [node.textContent,...node.children.flatMap(text)].join(' ')}
async function run({items=[],cancel=false,complete=true,race=false,offline=false}={}){
 const requests=[],messages=[];let loads=0,flushes=0,dialog;
 const del=element(),save=element(),itemsContainer=element();
 const context={del,save,row:element(),item:{id:'document-id'},document:{createElement:element,body:{append(node){dialog=node}}},editor:{async flush(){flushes++}},documentEditors:new Map([['document-id',{}]]),openDocumentEditors:new Set(),encodeURIComponent,
  $:()=>itemsContainer,refreshDocumentCatalogPreview:()=>loads++,captureDocumentDeleteContext:()=>()=>{},
  status:message=>messages.push(message),documentDeleteRequest:async(path,options={})=>{requests.push({path,options});if(offline)throw Error('Kontrola není dostupná.');if(options.method==='DELETE'){
   assert.deepEqual(JSON.parse(options.body),{confirm:'document-id',expectedRevision:'revision',force:items.length>0,expectedUsageRevision:'usage-revision'});
   if(race){const error=Error('Soubor se používá.');error.detail={code:'material_in_use',items:[{app:'kiosk',name:'Nové použití'}]};throw error;}return {ok:true};
  }return {id:'document-id',complete,canDelete:!items.length,items,name:'Řád.pdf',revision:'revision',usageRevision:'usage-revision'};}
 };
 vm.runInNewContext(source,context);let settled=false;const pending=del.onclick().then(()=>{settled=true});
 for(let i=0;i<100&&!dialog&&!settled;i++)await Promise.resolve();
 if(dialog){const actions=dialog.children.at(-1),button=actions.children[cancel?0:1];button.onclick();}
 await pending;
 assert.equal(del.disabled,false);assert.equal(save.disabled,false);assert.equal(flushes,1);
 return {requests,dialog,text:vm.runInNewContext('usagePanel',context).children.map(text).join(' '),messages,loads};
}
let r=await run({items:[{app:'kiosk',name:'Hala',location:'Řády'}]});
assert.equal(r.requests.length,2);assert.ok(r.dialog);assert.equal(r.loads,1);
assert.match(text(r.dialog),/Hala/);assert.doesNotMatch(text(r.dialog),/Podrobnosti vazeb/);
r=await run({complete:false});assert.equal(r.requests.length,1);assert.equal(r.dialog,undefined);
r=await run({cancel:true});assert.equal(r.requests.length,1);assert.ok(r.dialog);assert.equal(r.loads,0);
r=await run();assert.equal(r.requests.length,2);assert.equal(r.loads,1);
r=await run({race:true});assert.equal(r.loads,0);assert.match(r.messages.join(' '),/Soubor se používá/);assert.match(r.text,/Nové použití/);
r=await run({offline:true});assert.equal(r.requests.length,1);assert.equal(r.dialog,undefined);
console.log('Deletion UI warns about used files and confirms before deletion.');
