const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const live=fs.readFileSync(path.join(root,'index.html'),'utf8');
const published=fs.readFileSync(path.join(root,'published.html'),'utf8');
const renderer=fs.readFileSync(path.join(root,'documents-view.js'),'utf8');
for(const html of [live,published]){
 assert.match(html,/design-system\/documents-layout\.js\?v=20261213-shared-documents-r1/);
 assert.match(html,/design-system\/output-header\.js\?v=20261213-shared-documents-r1/);
 assert.match(html,/class="shell edu-output-page"/);
 assert.match(html,/documents-view\.js\?v=20261213-documents-footer-ready-r1/);
}
assert.doesNotMatch(published,/EduvizeDocumentsPublishedPresentation/);
assert.doesNotMatch(renderer,/function documentCatalogLayout\(/);
assert.match(renderer,/EduvizeDocumentsLayout\.catalog\(/);
assert.match(renderer,/documentsLayout\.apply\(snapshot\.presentation,metrics\)/);
console.log('Documents live preview and publication use the same layout and renderer.');
