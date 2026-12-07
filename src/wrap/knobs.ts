/*
  the knobs for the weekly wrap.
*/

// sunday at 9 pm eastern, the week's draft goes to #wrap for my ok
export const RUN_WEEKDAY = 0; // 0 = sunday
export const RUN_HOUR = 21;
export const RUN_MINUTE = 0;

// where drafts go, with publish and redo buttons
export const WRAP_CHANNEL_ID = '1579339137134108683';

// haiku: quick and a fraction of a cent per wrap
export const MODEL = 'claude-haiku-5-5';

// tries before giving up when the sentence doesn't check out against the facts
export const ATTEMPTS = 3;

// length limits, in characters, for the whole wrap and for each line. a
// line is asked to stay under MAX_LINE, with a little slack when checked
export const MIN_LENGTH = 80;
export const MAX_LENGTH = 320;
export const MAX_LINE = 90;
export const LINE_SLACK = 10;
