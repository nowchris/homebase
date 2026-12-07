/*
  how i'd build this: every slash command lives here twice over: its
  definition (what discord shows in the / menu) and its handler (what
  runs when i use it). the sync job sends the definitions to discord, and
  the route looks up handlers by name, so adding a command is one entry
  in this list.

  from scratch you'd do the same: a json list for discord's api and a
  switch statement on the command name.
*/
import { status } from './status';
import { krillion } from './krillion';
import { brew } from './brew';
import { wrap } from './wrap';
import type { Command } from './command';

export { Refusal, type Command } from './command';

export const commands: Command[] = [status, krillion, brew, wrap];
