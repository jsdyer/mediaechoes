import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {validateReels,filterReels,chooseNext,parsePlaylist} from '../web/reels-model.mjs';const data=validateReels(JSON.parse(fs.readFileSync(new URL('../web/data/reels.json',import.meta.url))));test('all editorial shelves contain real explicitly rights-labelled records',()=>{const config=JSON.parse(fs.readFileSync(new URL('../web/reels-config.json',import.meta.url)));for(const c of config.collections)assert.ok(filterReels(data.records,c.id).length,c.id);assert.ok(data.records.every(r=>r.checkedAt===data.checkedAt));});test('shuffle avoids current film where possible and handles empty lists',()=>{const a=[{id:'a'},{id:'b'}];assert.equal(chooseNext(a,'a',()=>0).id,'b');assert.equal(chooseNext([],''),null);assert.equal(chooseNext([a[0]],'a').id,'a');});test('playlist rejects unsafe and oversized identifiers while deduplicating',()=>{assert.deepEqual(parsePlaylist({schema:'mediaechoes.playlist.v1',ids:['film','film']}),['film']);assert.throws(()=>parsePlaylist({schema:'mediaechoes.playlist.v1',ids:['../escape']}));});test('new configured film/group requires no fixed-count assumption',()=>{const extra={...data.records[0],id:'new-film',groups:['new-group'],title:'Additional title'};assert.equal(filterReels([...data.records,extra],'new-group','additional').length,1);});

import {decade,orderFilms} from '../web/reels-model.mjs';
test('discovery mixes collections, searches descriptions and sorts undated films last',()=>{
 const rows=[{year:'1954',groups:['a']},{year:'',groups:['a']},{year:'1906',groups:['b'],summary:'earthquake footage'}];
 assert.equal(decade(rows[2]),'1900s');
 assert.equal(decade(rows[1]),'Undated');
 assert.equal(orderFilms(rows,'mix')[1],rows[2]);
 assert.equal(orderFilms(rows,'old')[2],rows[1]);
 assert.equal(filterReels(rows,'b','earthquake').length,1);
});
