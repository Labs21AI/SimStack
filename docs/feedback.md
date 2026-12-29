# Shared capacity experiments

Import runFeedback from core/index.mjs and pass the contents of examples/shared-capacity.json. Each actor adds jobs to its queue. Actors share one capacity pool in proportion to their outstanding jobs. Unfinished jobs carry forward and incur the actor's penalty every tick including the last. There is no extra terminal charge.

The next period loses a percentage of outstanding jobs to coordination overhead, capped at half of installed capacity. Recovery offsets that loss each tick. Set wear to zero to remove this feedback while retaining the queues. Tick numbers start at zero. The mechanics are illustrative assumptions.
