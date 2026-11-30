import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html=fs.readFileSync(new URL('../config.html',import.meta.url),'utf8');
for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(match[1]);
const start=html.indexOf('const usagePanel=');
const confirm=html.indexOf('function confirmDocumentDeletion(',start);
const deletion=html.indexOf('del.onclick=async()=>',confirm);
const source=html.slice(start,confirm)+html.slice(deletion,html.indexOf('const summary=',deletion));

function element(){return {children:[],append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},setAttribute(){},removeAttribute(){},querySelectorAll(){return []},textContent:''};}
async function run({cancel=false,race=false,offline=false,invalid=false,identityChanged=false}={}){
 const requests=[],messages=[];let confirms=0,flushes=0,refreshes=0;
 const del=element(),save=element(),items=element();
 const context={del,save,row:element(),item:{id:'document-id'},document:{createElement:element},editor:{async flush(){flushes++}},documentEditors:new Map([['document-id',{}]]),openDocumentEditors:new Map([['document-id',{}]]),encodeURIComponent,
  $:id=>id==='items'?items:element(),refreshDocumentCatalogPreview:()=>refreshes++,status:message=>messages.push(message),
  captureDocumentDeleteContext:()=>()=>{if(identityChanged)throw Error('Přihlášení se změnilo.');},
  confirmDocumentDeletion:async name=>{confirms++;assert.equal(name,'Řád.pdf');return !cancel;},
  documentDeleteRequest:async(path,options,check)=>{check();requests.push({path,options});if(offline)throw Error('Kontrola není dostupná.');if(options.method==='DELETE'){
   assert.deepEqual(JSON.parse(options.body),{confirm:'document-id',expectedRevision:'revision'});
   if(race)throw Error('Dokument se od kontroly změnil.');return {ok:true};
  }return invalid?{id:'wrong',name:'Řád.pdf',revision:'revision'}:{id:'document-id',name:'Řád.pdf',revision:'revision'};}
 };
 vm.runInNewContext(source,context);await del.onclick();
 assert.equal(del.disabled,false);assert.equal(save.disabled,false);assert.equal(flushes,1);
 return {requests,confirms,refreshes,messages};
}

let result=await run({cancel:true});assert.equal(result.requests.length,1);assert.equal(result.confirms,1);assert.equal(result.refreshes,0);
result=await run();assert.equal(result.requests.length,2);assert.equal(result.confirms,1);assert.equal(result.refreshes,1);assert.match(result.messages.at(-1),/smazán/);
result=await run({race:true});assert.equal(result.requests.length,2);assert.equal(result.refreshes,0);assert.match(result.messages.at(-1),/změnil/);
for(const options of [{offline:true},{invalid:true},{identityChanged:true}]){result=await run(options);assert.equal(result.requests.length,options.identityChanged?0:1);assert.equal(result.confirms,0);assert.equal(result.refreshes,0);}
console.log('Deletion UI: saved edit, explicit confirmation, revision race and identity/lookup failures passed.');
