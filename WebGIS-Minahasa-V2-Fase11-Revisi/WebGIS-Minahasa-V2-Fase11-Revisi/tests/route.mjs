import assert from 'node:assert/strict';
import {fetchRoadRoute} from '../js/modules/peta/roadRoute.js';
const a={lat:1,lng:124},b={lat:2,lng:125};
const route={distance:1000,duration:120,geometry:{type:'LineString',coordinates:[[124,1],[125,2]]}};
assert.deepEqual(await fetchRoadRoute(a,b,undefined,async url=>{assert.ok(url.includes('124,1;125,2'));return {ok:true,json:async()=>({code:'Ok',routes:[route]})}}),route);
await assert.rejects(fetchRoadRoute(a,b,undefined,async()=>({ok:false})));
await assert.rejects(fetchRoadRoute(a,b,undefined,async()=>({ok:true,json:async()=>({code:'NoRoute'})})));
console.log('3 route tests passed');
