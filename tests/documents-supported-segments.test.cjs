const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = {
  EduvizeNSPLayouts: {
    layouts: {landscape: {1: [[3840, 2160], [1200, 2160]]}},
  },
  EduvizeNSPPicker: {contentAllowed: (width, height, orientation, style, block) => block === 1}
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../documents-output-actions.js'), 'utf8'), {window: root});
const presentation = root.EduvizeDocumentsOutputBridge.presentation;
assert.equal(presentation({segment: {orientation: 'landscape', style: 1, block: 1}}, 'nsp', 'interactive').mode, 'nsp');
assert.throws(() => presentation({segment: {orientation: 'landscape', style: 1, block: 2}}, 'nsp', 'interactive'), /dostupný segment/);
console.log('Documents reject segments blocked by the shared rule');
