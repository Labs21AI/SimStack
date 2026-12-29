// SPDX-License-Identifier: MPL-2.0
import { futureBlocks } from "./ramp.mjs";
import { capacityLoss, validateReplay } from "./replay.mjs";

// 0 holds capacity, -1 and +1 move by one fixed increment.
// Optimize subsequent steps without revealing which scenario materializes.
export function rankMoves(opening, move, blocks, penalty, horizon, linked = true) {
  if (![1,2,3].includes(horizon) || ![opening,move,penalty].every(x=>Number.isFinite(x)&&x>=0) ||
      !Array.isArray(blocks) || !blocks.length || blocks.length>1000 ||
      !Array.from(blocks).every(row=>Array.isArray(row)&&row.length>=horizon&&
        Array.from(row.slice(0,horizon)).every(x=>Number.isFinite(x)&&x>=0)))
    throw Error("Invalid planning menu");
  function choices(level, depth) {
    return [0,-1,1].map(action=>{
      const capacity = Math.max(0, level + action * move);
      const cost = blocks.reduce((sum,path)=>sum+capacityLoss(capacity,path[depth],penalty),0)/blocks.length;
      const later = depth+1 === horizon ? 0 :
        choices(linked ? capacity : opening, depth+1)[0].expected;
      return { action, capacity, expected:cost+later };
    }).sort((a,b)=>a.expected-b.expected);
  }
  return choices(opening,0);
}

export function compareHorizons(spec, linked=true) {
  validateReplay(spec);
  const { split, values, penalty } = spec;
  const initial=values[split-12], move=initial*.05;
  const state=[initial,initial,initial], totals=[0,0,0], rows=[];
  for(let t=split;t<values.length;t++){
    const {blocks}=futureBlocks(values.slice(0,t-3),t);
    const decisions=state.map((opening,i)=>{
      const h=Math.min(i+1,values.length-t);
      const best=rankMoves(linked?opening:initial,move,blocks,penalty,h,linked)[0];
      state[i]=best.capacity;
      const loss=capacityLoss(best.capacity,values[t],penalty);
      totals[i]+=loss;
      return {...best,loss};
    });
    rows.push({t,decisions});
  }
  return {linked,rows,totals,savings:totals.map(x=>totals[0]?1-x/totals[0]:null)};
}
