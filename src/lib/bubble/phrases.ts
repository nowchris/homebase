/*
  the speech bubble's lines, each paired with the effect it plays on my
  name while it types. add a line by adding an entry; a new effect is a
  new file in ./effects and a name in the list there.
*/
import type { EffectName } from './effects';

export interface Phrase {
  text: string;
  effect: EffectName;
}

export const PHRASES: Phrase[] = [
  { text: 'yes, i’ve seen game of thrones', effect: 'swords' },
  { text: 'weirdly enough my favorite season is not winter', effect: 'sunrise' },
  { text: 'yup, like the weather!', effect: 'snowfall' },
  { text: 'fun fact: family trees show it used to be snowden', effect: 'snowden' },
  { text: 'can you believe they mispronounced my last name at graduation?', effect: 'gradcap' },
  { text: 'unfortunately not related to brittany, love her movies!', effect: 'brittany' },
];

// typing feel, in milliseconds
export const TYPE_EVERY = 48;
export const ERASE_EVERY = 22;
// a new line on its own this often; a click skips ahead
export const CYCLE_EVERY = 6_500;
