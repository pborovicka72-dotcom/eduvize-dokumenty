import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
for(const name of ['index.html','published.html']){
 const html=fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
 const source=html.match(/function loadPdf\([\s\S]*?\n\}(?=\nlet pendingPreviews)/)[0];
 let fail=false;const requests=[];
 const scope={pdfLibraryReady:Promise.resolve(true),previewCache:new Map(),window:{pdfjsLib:{GlobalWorkerOptions:{},getDocument(options){requests.push(options);return {promise:fail?Promise.reject(Error('PDF unavailable')):Promise.resolve({pages:3})};}}},fileUrl:doc=>'/file/'+doc.id};
 vm.runInNewContext(source,scope);
 const first=scope.loadPdf({id:'a'}),second=scope.loadPdf({id:'a'});assert.equal(first,second);await Promise.all([first,second]);
 assert.equal(requests.length,1);assert.equal(requests[0].url,'/file/a');assert.equal(requests[0].isEvalSupported,false);
 fail=true;await assert.rejects(scope.loadPdf({id:'b'}));fail=false;await scope.loadPdf({id:'b'});assert.equal(requests.length,3);
 assert.match(html,/src="\/eduvize-styly\/design-system\/vendor\/pdfjs-3\.11\.174\/pdf\.min\.js"/);
 assert.match(html,/workerSrc='\/eduvize-styly\/design-system\/vendor\/pdfjs-3\.11\.174\/pdf\.worker\.min\.js'/);
}
console.log('Live and published Documents share the local PDF library, stream by URL, coalesce requests and retry failures.');
