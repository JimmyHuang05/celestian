import assert from 'node:assert/strict'
import {snapToCoast} from '../src/coast-snap.js'
const land=[{points:[[10,10],[30,10],[30,30],[10,30]],box:[10,10,30,30]},{points:[[50,10],[60,10],[60,20],[50,20]],box:[50,10,60,20]}]
assert.deepEqual(snapToCoast([0,20],land),[10,20])
assert.deepEqual(snapToCoast([47,15],land),[50,15])
assert.deepEqual(snapToCoast([0,0],land),[10,10])
const inland=[20,20];assert.equal(snapToCoast(inland,land),inland)
assert.deepEqual(snapToCoast([10,20],land),[10,20])
console.log('Passed: nearest coast segment, nearest island, corner, inland/lake preserved, boundary')
