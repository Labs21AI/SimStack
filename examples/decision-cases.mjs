// SPDX-License-Identifier: MPL-2.0
import { runFeedback } from "../core/feedback.mjs";

export const levels=["short build","delayed build","wear","competition"];
function randomStream(seed){
  let x=seed;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};
}
function caseInputs(seed){
  const rnd=randomStream(seed);
  const draw=(a,b)=>a+Math.floor(rnd()*(b-a+1));
  const base=draw(78,117), slope=draw(-3,3), split=draw(32,68);
  const forecast=Array.from({length:8},(_,t)=>Math.max(1,base+t*slope+draw(-9,9)));
  const project={start:0,units:draw(12,36),price:draw(80,650),delay:draw(2,4),disruption:draw(3,14)};
  const actors=[0,1].map(i=>({
    id:"queue"+i,penalty:draw(1,4),budget:draw(600,1900),bid:draw(1,3),ceiling:draw(4,7),
    arrivals:forecast.map(x=>i ? x-Math.round(x*split/100) : Math.round(x*split/100))
  }));
  return {project,actors,wear:draw(10,36),recovery:draw(1,7)};
}
function configure(input,level){
  const {project,actors,wear,recovery}=input;
  return {capacity:100,actors,wear:level>=2?wear:0,recovery,
    project:level===0?{...project,delay:1,disruption:0}:project,
    allocation:level===3?"auction":"proportional"};
}
function realize(spec,seed,shift){
  const rnd=randomStream(seed), factor=.85+.3*rnd();
  const shock=rnd()<.5?.65:1.35;
  const actors=spec.actors.map(a=>({...a,arrivals:a.arrivals.map((x,t)=>
    Math.round(x*factor*(.85+.3*rnd())*(shift&&t>=2?shock:1)))}));
  return {...spec,actors,wear:shift?Math.floor(spec.wear/2):spec.wear,
    project:{...spec.project,delay:spec.project.delay+Number(shift)}};
}
function costs(spec){
  return [runFeedback({...spec,project:undefined}).ends.cost,runFeedback(spec).ends.cost];
}
export function sampleDecision(inputSeed,outcomeSeed,level,shift=false){
  const spec=configure(caseInputs(inputSeed),level);
  const {units,price,delay,disruption}=spec.project;
  const features=[units,price,delay,disruption,spec.wear,spec.recovery,Number(level===3),
    ...spec.actors.flatMap(a=>[a.penalty,a.budget,a.bid,a.ceiling,...a.arrivals])];
  const projections=costs(spec);
  const actual=costs(realize(spec,outcomeSeed,shift));
  return {features,projections,actual};
}
