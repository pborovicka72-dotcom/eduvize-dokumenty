import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source=readFileSync(new URL('../documents-view.js',import.meta.url),'utf8');
const readiness=source.slice(source.indexOf('let firstCatalogResolved=false;'),source.indexOf('function node(',source.indexOf('let firstCatalogResolved=false;')));
const refresh=source.slice(source.indexOf('async function refreshLive(){'),source.indexOf('\nlet pdfResize=',source.indexOf('async function refreshLive(){')));

function setup({documentId}={}){
 let resolveFetch,rendered=false;
 const loading={hidden:false,style:{display:'',setProperty(){}}};
 const document={documentElement:{dataset:{},classList:{values:new Set(),add(name){this.values.add(name);},contains(name){return this.values.has(name);}}},getElementById(){return loading;}};
 const params=new URLSearchParams(`preview=1${documentId?`&document=${documentId}`:''}`);
 const context=vm.createContext({document,params,isPublished:false,directDocument:false,standaloneDocument:!!documentId,webOutput:true,docs:[],category:null,selected:null,screen:'folders',fetch:()=>new Promise(resolve=>{resolveFetch=resolve;}),schoolQuery:()=>'',window:{EduvizeOutputModes:{mode:()=> 'web'}},showFolders(){rendered=true;},showDocument(){rendered=true;context.directDocument=true;},requestAnimationFrame(callback){callback();}});
 vm.runInContext(`${readiness}\n${refresh}`,context);
 return {context,document,loading,fetchDone(items){resolveFetch({ok:true,json:async()=>({items})});},rendered:()=>rendered};
}

test('Documents signals preview readiness only after the catalog has rendered',async()=>{
 const app=setup(),pending=app.context.refreshLive();
 assert.equal(app.document.documentElement.dataset.eduPreviewReady,undefined);
 app.fetchDone([]);
 await pending;
 assert.equal(app.rendered(),true);
 assert.equal(app.document.documentElement.dataset.eduPreviewReady,'true');
});

test('A direct document waits for its first page before revealing the preview',async()=>{
 const id='a'.repeat(32),app=setup({documentId:id});
 const pending=app.context.refreshLive();
 app.fetchDone([{id,mime:'application/pdf'}]);
 await pending;
 assert.equal(app.rendered(),true);
 assert.equal(app.document.documentElement.dataset.eduPreviewReady,undefined);
 app.context.documentReady();
 assert.equal(app.document.documentElement.dataset.eduPreviewReady,'true');
});
