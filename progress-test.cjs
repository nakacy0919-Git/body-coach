const assert=require('node:assert/strict');
const C=require('./progress-core');
const today='2027-01-02';
const logs=[
{date:'2027-01-01',kind:'workout',name:'腕立て伏せ 20回',seconds:0},
{date:today,kind:'workout',name:'スクワット ５２回',seconds:0},
{date:today,kind:'workout',name:'スクワット',reps:10,seconds:30},
{date:today,kind:'workout',name:'腹筋 10回×3セット',seconds:0},
{date:today,kind:'workout',name:'ウォーキング',seconds:900,distanceMeters:1200,outdoorMode:'walk'},
{date:today,kind:'workout',name:'ランニング',seconds:600,outdoorMode:'run'},
{date:today,kind:'rest',name:'休息日',seconds:0},
{date:'2027-01-03',kind:'workout',name:'スクワット 100回',seconds:0}];
const p=C.period(logs,today,'7');
assert.equal(p.summary.reps,112);assert.equal(p.summary.seconds,1530);assert.equal(p.summary.days,2);assert.equal(p.summary.sessions,6);assert.equal(p.summary.distance,1200);assert.equal(p.summary.distanceUnknown,1);
assert.equal(p.summary.exercises[0].name,'スクワット');assert.equal(p.summary.exercises[0].reps,62);assert.equal(p.buckets.length,7);assert.equal(p.buckets.at(-1).reps,92);assert.equal(C.calendar(logs,today).at(-1).sessions,5);
assert.equal(C.exercise({kind:'workout',name:'4分 HIIT'}).reps,0);
assert.equal(C.exercise({kind:'workout',name:'スクワット 10回',reps:0}).reps,0);
assert.equal(C.period([],today,'all').buckets.length,1);
assert.equal(C.period(logs,today,'90').summary.reps,112);
assert.equal(C.validDate('2027-02-30'),false);
console.log('Progress aggregation: all assertions passed.');
