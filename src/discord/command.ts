/*
  what every slash command is made of, kept apart from the list in
  commands.ts so a command file can import it without importing the
  list that imports the command.
*/
export interface Command {
  // what discord shows: https://discord.com/developers/docs/interactions/application-commands
  definition: { name: string; description: string; options?: unknown[] };
  // true: the reply posts in the channel, so the channel keeps a log.
  // otherwise only i see it
  inChannel?: boolean;
  // returns the reply text. it runs after discord has been told "thinking…",
  // so it can take longer than discord's 3-second limit
  run(env: Env, options: Record<string, string | number | boolean>): Promise<string>;
}

// throw this for "that didn't work, here's why": the reply goes to me
// alone with a ❌, even from a command that normally posts in the channel
export class Refusal extends Error {}

// discord's number for a text option
export const TEXT = 3;
