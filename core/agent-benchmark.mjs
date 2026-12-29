// SPDX-License-Identifier: MPL-2.0
import { futureBlocks } from "./ramp.mjs";
import { capacityLoss, validateReplay } from "./replay.mjs";

function sequenceCost(plan, demand) {
  if(typeof plan !== "string" || !/^[HDU]{3}$/.test(plan)) throw Error("Use three H/D/U moves");
  let level=100;
  return [...plan].reduce((sum,letter,i)=>{
    level+=({H:0,D:-5,U:5})[letter];
    return sum+capacityLoss(level,demand[i],3);
  },0);
}

export function planningCases(series) {
  if(!Array.isArray(series)||!series.length||series.length>9) throw Error("Use 1–9 histories");
  return series.flatMap((s,i)=>{
    validateReplay(s);
    if(s.split!==168||s.values.length!==252||s.firstMonth!=="2005-01"||s.penalty!==3)
      throw Error("Use the historical benchmark window");
    return [181+3*i,222+3*i].map(t=>{
      const base=s.values[t-12];
      const {point,blocks}=futureBlocks(s.values.slice(0,t-3),t);
      const normalize=x=>100*x/base;
      const paths=blocks.map(row=>row.map(normalize));
      const menu=[];
      for(const a of "HDU")for(const b of "HDU")for(const c of "HDU"){
        const plan=a+b+c;
        const loss=paths.reduce((sum,row)=>sum+sequenceCost(plan,row),0)/paths.length;
        menu.push({plan,loss});
      }
      menu.sort((a,b)=>a.loss-b.loss);
      const round=x=>Math.round(x*10)/10;
      const forecast=point.map((v,j)=>{
        const sorted=paths.map(row=>row[j]).sort((a,b)=>a-b);
        return [v*100/base,sorted[29],sorted[44]].map(round);
      });
      const plain={caseId:i*2+(t>=222?2:1),forecast};
      const assisted={...structuredClone(plain),top:menu.slice(0,3).map(x=>[x.plan,round(x.loss)])};
      return {plain,assisted,t,id:s.id,actual:s.values.slice(t,t+3).map(normalize)};
    });
  });
}

export function scorePlans(cases,plain,assisted) {
  if(!cases.length||![plain,assisted].every(a=>Array.isArray(a)&&a.length===cases.length))
    throw Error("Provide one answer per case in each arm");
  const rows=cases.map(({actual,id,t,assisted:info},i)=>({
    id,t,plain:sequenceCost(plain[i],actual),assisted:sequenceCost(assisted[i],actual),
    planner:sequenceCost(info.top[0][0],actual),hold:sequenceCost("HHH",actual)
  }));
  const totals=Object.fromEntries(["plain","assisted","planner","hold"].map(k=>
    [k,rows.reduce((s,r)=>s+r[k],0)]));
  return {rows,totals,improvement:totals.plain?1-totals.assisted/totals.plain:null,
    wins:rows.filter(r=>r.assisted<r.plain).length,ties:rows.filter(r=>r.assisted===r.plain).length};
}

// Supply fresh model contexts, the same model and the same output limit per arm.
export async function compareAgents(series,decide) {
  const cases=planningCases(series);
  const answers={plain:[],assisted:[]};
  for(const [i,c] of cases.entries()){
    for(const arm of i%2?["assisted","plain"]:["plain","assisted"]){
      const plan=await decide(structuredClone(c[arm]));
      sequenceCost(plan,c.actual);
      answers[arm].push(plan);
    }
  }
  return {answers,...scorePlans(cases,answers.plain,answers.assisted)};
}
