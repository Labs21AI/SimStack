// SPDX-License-Identifier: MPL-2.0
import { compareHorizons } from "../../core/horizons.mjs";
import { expansion, loadPanel } from "./panel.mjs";

const original=["ENPLANE","MRTSSM7225USN","HOUSTNSA","IPG2211N"];
for(const [name,ids] of Object.entries({original,expansion})){
  const series=loadPanel(ids);
  for(const linked of [false,true]){
    const scores=series.map(s=>compareHorizons(s,linked).savings);
    const means=[0,1,2].map(i=>scores.reduce((sum,x)=>sum+x[i],0)/scores.length);
    console.log(JSON.stringify({name,linked,ids,scores,means}));
  }
}
