// SPDX-License-Identifier: MPL-2.0
import { shareCapacity, allocateTiers } from "./capacity.mjs";

const integer = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
export function runFeedback(spec) {
  const { capacity, wear, recovery, actors } = spec;
  const steps = actors?.[0]?.arrivals?.length;
  if (!integer(capacity, 1, 100000) || !integer(wear, 0, 100) ||
      !integer(recovery, 0, 100000) || !Array.isArray(actors) ||
      !integer(actors.length, 1, 32) || !integer(steps, 1, 365) ||
      !Array.from(actors).every(a => typeof a?.id === "string" && a.id.trim() &&
        integer(a.penalty, 1, 1000) && Array.isArray(a.arrivals) &&
        a.arrivals.length === steps && Array.from(a.arrivals).every(x => integer(x,0,100000))) ||
      new Set(actors.map(a => a.id)).size !== actors.length)
    throw Error("Expected distinct actors with aligned integer demand and valid capacity settings.");

  const auction = spec.allocation === "auction";
  if (spec.allocation !== undefined && !["auction","proportional"].includes(spec.allocation))
    throw Error("Unknown allocation policy");
  if (auction && !actors.every(a => integer(a.budget,0,1000000000) &&
      integer(a.bid,1,99) && integer(a.ceiling,a.bid,99)))
    throw Error("Each bidder needs a budget, opening bid and ceiling");
  const wallets = actors.map(a => a.budget);
  const bids = actors.map(a => a.bid);
  let treasury = 0;
  const project = spec.project;
  if (project !== undefined && (!project || !integer(project.start,0,steps-1) ||
      !integer(project.delay,1,365) || !integer(project.units,1,100000) ||
      !integer(project.price,0,1000000000) || !integer(project.disruption,0,capacity)))
    throw Error("Invalid expansion project");
  const frames = [];
  let backlog = actors.map(() => 0);
  let damage = 0, cost = 0, served = 0;
  for (let tick = 0; tick < steps; tick++) {
    const committed = project && tick >= project.start;
    const building = committed && tick < project.start + project.delay;
    const installed = capacity + (committed && !building ? project.units : 0);
    const available = Math.max(0, installed - damage - (building ? project.disruption : 0));
    const expense = project?.start === tick ? project.price : 0;
    const demand = actors.map((a,i) => a.arrivals[tick] + backlog[i]);
    // Bidders know their own queue and wallet. Price ties share proportionally.
    const requests = auction ? demand.map((x,i)=>Math.min(x,Math.floor(wallets[i]/bids[i]))) : demand;
    const grants = auction ? allocateTiers(requests,available,bids.map(b=>99-b)) :
      shareCapacity(requests, available);
    const payments = auction ? grants.map((x,i)=>x*bids[i]) : [];
    const offers = auction ? bids.slice() : [];
    backlog = demand.map((x,i) => x - grants[i]);
    if (auction) actors.forEach((a,i)=>{
      wallets[i] -= payments[i];
      treasury += payments[i];
      bids[i] = backlog[i] ? Math.min(a.ceiling,bids[i]+1) : Math.max(a.bid,bids[i]-1);
    });
    const waiting = backlog.reduce((s,x) => s + x, 0);
    const loss = backlog.reduce((s,x,i) => s + x * actors[i].penalty, 0);
    cost += loss + expense;
    served += grants.reduce((s,x) => s+x, 0);
    // Only unfinished work creates overhead. Keep at least half the plant usable.
    const overhead = Math.ceil(Math.min(waiting,installed) * wear / 100);
    damage = Math.min(Math.floor(installed/2), Math.max(0, damage + overhead - recovery));
    frames.push({tick, ...(auction ? {offers,payments,wallets:wallets.slice()} : {}),expense,installed,available,demand,grants,backlog,loss,nextDamage:damage});
  }
  return {frames, ends:{cost,served,backlog,damage,...(auction ? {treasury,wallets} : {})}};
}
