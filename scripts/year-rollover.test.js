'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const weeks = require('../js/flight-weeks.js');
const legacy = {archiveFile:'archive.json',year: 2026, archiveThroughWeek: 51, liveWeek: 53, liveFile:'2026-W53.json', archiveFlights: 1, generatedAt:'same'};
const archive = {flights:[{id:'old',sourceWeek:51,pilot:{id:'p'},times:{durationMinutes:20}}],generatedAt:'same'};
test('UTC ISO week-year and validated cutoff across January', () => {
  assert.equal(weeks.weekKey(new Date('2027-01-01T01:00:00Z')), '2026-W53');
  assert.equal(weeks.weekKey(new Date('2027-01-04T00:00:00Z')), '2027-W01');
  assert.equal(weeks.weekKey(new Date('2027-01-04T00:30:00+02:00')), '2026-W53');
  assert.throws(() => weeks.monday('2027-W53'));
  assert.deepEqual(weeks.weekPlan(legacy, archive, new Date('2027-01-04')).weekKeys, ['2026-W52','2026-W53','2027-W01']);
  const next = {...legacy,year:2027,archiveThrough:'2026-W53',liveWeekKey:'2027-W02'};
  assert.deepEqual(weeks.weekPlan(next, archive, new Date('2027-01-11')).weekKeys, ['2027-W01','2027-W02']);
  assert.throws(() => weeks.weekPlan(legacy, {...archive,flights:[]}));
  assert.throws(() => weeks.weekPlan(legacy, {...archive,generatedAt:'different'}));
});
test('browser history retains old flights and loads W01, incomplete history blocks saves', async () => {
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : ['2027-01-04T12:00:00Z'])); } }
  const requested = [];
  const data = {'manifest.json':legacy,'archive.json':archive,'2026-W52.json':[],'2026-W53.json':[],
    '2027-W01.json':[{pilot_id:'p',flights:[{_id:'new',durationAct:30,close:'2027-01-04T11:00:00Z'}]}]};
  const context = {window:{UCAAFlightWeeks:{...weeks,weekPlan:(m,a)=>weeks.weekPlan(m,a,new FakeDate())}}, Date:FakeDate,
    fetch:async url=>{const file=url.split('/').pop().split('?')[0];requested.push(file);return {ok:file in data,status:file in data?200:404,json:async()=>JSON.parse(JSON.stringify(data[file]))};}};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/flights-loader.js'),'utf8'),context);
  const loader=context.window.UCAAFlightData;
  const bundle=await loader.loadWeeklyFlights();
  assert.equal(bundle.currentWeekKey,'2027-W01');
  assert.deepEqual(Array.from(bundle.flights,x=>x.id),['old','new']);
  assert.ok(loader.isHistoryComplete());
  assert.ok(requested.includes('2027-W01.json'));
  delete data['2026-W53.json'];
  await loader.reloadWeeklyFlights();
  assert.equal(loader.isHistoryComplete(),false);
});
