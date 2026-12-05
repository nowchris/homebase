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

export interface Command {
  // what discord shows: https://discord.com/developers/docs/interactions/application-commands
  definition: { name: string; description: string; options?: unknown[] };
  // returns the reply text. it runs after discord has been told "thinking…",
  // so it can take longer than discord's 3-second limit
  run(env: Env, options: Record<string, string | number | boolean>): Promise<string>;
}

export const commands: Command[] = [status];
