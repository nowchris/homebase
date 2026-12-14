// when the nightly rank history runs, on new york's clock (after the
// stat collectors, so their newest rows are in)
export const RUN_HOUR = 0;
export const RUN_MINUTE = 40;

// past totals filled in per run, for the stats that cost a lookup each.
// a fresh install fills its year over a few nights rather than all at
// once, which keeps each run well inside the worker's request limit
export const LISTENED_PER_RUN = 10;
export const PLAYED_PER_RUN = 4;
