// SPDX-License-Identifier: MPL-2.0
// A shared FIFO line. Each arrival takes the earliest available server.
function queueJobs(config) {
  if (
    config?.version !== "queue-1" ||
    Object.keys(config).some((k) => !["version", "servers", "batches"].includes(k)) ||
    !Number.isInteger(config.servers) ||
    config.servers < 1 ||
    config.servers > 100 ||
    !Array.isArray(config.batches) ||
    !config.batches.length ||
    config.batches.length > 100
  )
    throw Error("Use queue-1 with 1–100 servers and 1–100 arrival batches.");
  const jobs = [];
  for (const batch of config.batches) {
    if (
      !Array.isArray(batch) ||
      batch.length !== 4 ||
      !batch.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000000)
    )
      throw Error("Each batch needs four nonnegative integers up to 1,000,000.");
    const [first, count, spacing, service] = batch;
    if (!count || !service || jobs.length + count > 20000)
      throw Error("Use positive counts and service times, up to 20,000 jobs total.");
    for (let i = 0; i < count; i++) jobs.push({ arrival: first + i * spacing, service });
  }
  return jobs.sort((a, b) => a.arrival - b.arrival);
}
function runQueue(config) {
  const jobs = queueJobs(config);
  const free = Array(config.servers).fill(0);
  let peakWaiting = 0,
    next = 0,
    busy = 0;
  for (const [i, job] of jobs.entries()) {
    let server = 0;
    for (let j = 1; j < free.length; j++) if (free[j] < free[server]) server = j;
    job.server = server + 1;
    job.start = Math.max(job.arrival, free[server]);
    job.wait = job.start - job.arrival;
    job.finish = free[server] = job.start + job.service;
    busy += job.service;
    while (next <= i && jobs[next].start <= job.arrival) next++;
    peakWaiting = Math.max(peakWaiting, i + 1 - next);
  }
  const waits = jobs.map((job) => job.wait).sort((a, b) => a - b);
  const finish = Math.max(...free);
  const ends = {
    served: jobs.length,
    peakWaiting,
    meanWait: waits.reduce((a, b) => a + b, 0) / jobs.length,
    p90Wait: waits[Math.ceil(jobs.length * 0.9) - 1],
    finish,
    utilization: busy / ((finish - jobs[0].arrival) * free.length),
  };
  return { config: structuredClone(config), ends, jobs };
}
export { queueJobs, runQueue };
