// SPDX-License-Identifier: MPL-2.0
import { sampleDecision,levels } from "./decision-cases.mjs";

// Independent random streams for inputs and outcomes. Reuse paths across levels.
for (const [group,count,seed] of [["train",1500,8129],["test",1250,473921]]) {
  let x=seed;
  function next(){
    x^=x<<13; x^=x>>>17; x^=x<<5;
    return x>>>0;
  }
  for(let i=0;i<count;i++){
    const a=next(), b=next();
    for(const [level,name] of levels.entries()){
      const sample=sampleDecision(a,b,level);
      const shifted=group==="test"?sampleDecision(a,b,level,true).actual:null;
      console.log(JSON.stringify({group,i,name,...sample,shifted}));
    }
  }
}
