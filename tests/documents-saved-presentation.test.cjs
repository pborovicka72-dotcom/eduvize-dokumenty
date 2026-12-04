const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const live = {mode: 'nsp', geometry: {registryId: 'nsp-4k', registryVersion: 1, orientation: 'landscape', layoutId: 1, segmentId: 1}, interaction: 'interactive', kioskLayout: null};
const committed = {...live, interaction: 'display'};
let mounted;
const root = {
  EduvizeOutputActions: {canonicalSlot: p => JSON.stringify([p.mode, p.geometry])},
  location: {href: 'https://test.skola.eduvize.cz/eduvize-dokumenty/config.html', origin: 'https://test.skola.eduvize.cz'},
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../documents-output-actions.js'), 'utf8'), {window: root});
const elements = {copyButton: {}, openButton: {}};
const config = presentation => ({schemaVersion: 1, values: {layout: 'signage', 'video-sound': false}, segment: {orientation: 'landscape', style: 1, block: 1}, presentation});
root.EduvizeDocumentsOutputBridge.controller({
  auth: {status: () => ({connected: true, schoolId: '1', profileId: 'a'.repeat(32)})},
  profileAdapter: {read: () => config(live)},
  saved: {load: async () => ({config: config(committed)})},
  client: {},
  actions: {mount: options => {
    mounted = options;
    return {workflow: 'saved-copy-preview', withSavedCommit() {}, ensurePublishedFromSaved() {}, previewDraft() {}};
  }},
  elements,
  readPresentation: value => value.presentation,
  registeredAdapter: () => ({draft: (_config, presentation) => ({schemaVersion: 1, payloadVersion: 1, presentation})}),
});

(async () => {
  const savedCommit = {profileId: 'a'.repeat(32), appId: 'documents', revision: 1, config: config(committed)};
  assert.equal((await mounted.draft({savedCommit})).presentation.interaction, 'display');
  await assert.rejects(mounted.draft({savedCommit: {...savedCommit, config: config({...committed, geometry: {...committed.geometry, segmentId: 2}})}}), /Typ nebo segment/);
  await assert.rejects(mounted.draft({savedCommit: null}), /Nejprve uložte zvolený typ/);
  console.log('Documents publish the committed presentation within the same output slot');
})().catch(error => {console.error(error); process.exitCode = 1;});
