// SPDX-License-Identifier: MPL-2.0
import { runFeedback } from "./feedback.mjs";
import { validateReplay } from "./replay.mjs";

// Each activity proxy occupies one equal share in a hypothetical shared facility.
// The opening forecast repeats the most recent full year available at t-4.
export function replayEpisode(series, start) {
  if (!Array.isArray(series) || series.length !== 4 || !Number.isInteger(start) || start < 15)
    throw Error("Choose four series and an eligible start");
  const actors=series.map(s=>{
    validateReplay(s);
    if(s.firstMonth!=="2005-01" || start+12>s.values.length) throw Error("Incomplete window");
    const past=s.values.slice(start-15,start-3);
    const level=past.reduce((a,b)=>a+b,0)/12;
    const scale=x=>Math.round(25*x/level);
    const forecast=past.slice(3).concat(past.slice(0,3)).map(scale);
    const actual=s.values.slice(start,start+12).map(scale);
    return {id:s.id,forecast,actual};
  });
  const project={start:0,delay:2,units:20,price:200,disruption:5};
  function pair(key,wear){
    const spec={capacity:100,wear,recovery:4,actors:actors.map(a=>({
      id:a.id,penalty:1,arrivals:a[key]
    }))};
    return [runFeedback(spec),runFeedback({...spec,project})];
  }
  const choose=runs=>Number(runs[1].ends.cost<runs[0].ends.cost);
  const simple=choose(pair("forecast",0));
  const feedback=choose(pair("forecast",20));
  const results=pair("actual",20);
  const costs=results.map(r=>r.ends.cost);
  return {start,knownThrough:start-4,actors,results,summary:{
    simple,feedback,idleIfHeld:results[0].frames.reduce((s,f)=>s+f.available,0)-results[0].ends.served,hold:costs[0],build:costs[1],
    saved:costs[simple]-costs[feedback],regret:costs[feedback]-Math.min(...costs)
  }};
}
