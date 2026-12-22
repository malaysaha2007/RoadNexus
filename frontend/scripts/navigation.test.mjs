// node --experimental-strip-types --test scripts/navigation.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { guidance, locate, prepare, instruction } from "../src/services/navigation.ts";

const trip=prepare({
  key:"test", meters:2000, seconds:200, path:[[0,0],[.009,0],[.009,.009]],
  steps:["depart","turn","arrive"].map((kind,index)=>({
    index, kind, modifier:index===1 ? "right" : "", road:"Main Road",seconds:index===2 ? 0 : 100,
  })),
});
test("distance to turn follows the road and advances after passing the junction",()=>{
  const {progress}=locate(trip,{latitude:.0045,longitude:0});
  const guide=guidance(trip,progress);
  assert.equal(guide.distance,500);
  assert.equal(guide.next.text,"Turn right onto Main Road");
  assert.equal(guide.remaining,1500);
  assert.equal(Math.round(guide.seconds),150);
  assert.equal(guidance(trip,1050).next.kind,"arrive");
  assert.equal(guidance(trip,1990).arrived,true);
});
test("off-route locations are not matched to distant streets",()=>{
  assert.ok(locate(trip,{latitude:.0045,longitude:.001}).gap>65);
  assert.ok(locate(trip,{latitude:23,longitude:80}).gap>65);
});
test("roundabouts, forks and U-turns use specific directions",()=>{
  assert.equal(instruction({kind:"roundabout",modifier:"right",exit:3}),"At the roundabout take exit 3");
  assert.equal(instruction({kind:"fork",modifier:"slight left"}),"Keep left");
  assert.equal(instruction({kind:"continue",modifier:"uturn"}),"Make a U-turn");
});
