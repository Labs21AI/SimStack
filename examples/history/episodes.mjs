// SPDX-License-Identifier: MPL-2.0
import { loadPanel } from "./panel.mjs";
import { replayEpisode } from "../../core/episodes.mjs";
const panels={
  activity:["ENPLANE","MRTSSM7225USN","HOUSTNSA","IPG2211N"],
  industry:["IPG311N","IPG322N","IPG325N","IPG331N"]
};
const results=[];
for(const [panel,ids] of Object.entries(panels)){
  for(const date of ["2008-09","2016-01","2020-03"]){
    const [year,month]=date.split("-").map(Number);
    const r=replayEpisode(loadPanel(ids),(year-2005)*12+month-1);
    results.push({panel,date,...r});
  }
}
if(process.argv.includes("--json")) console.log(JSON.stringify(results));
else console.table(results.map(({panel,date,summary})=>({panel,date,...summary})));
