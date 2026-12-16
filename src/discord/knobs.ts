/*
  the knobs for the discord bot.
*/

export const DISCORD_API = 'https://discord.com/api/v10';

// the private server the bot lives in. right-click the server icon in
// discord (with developer mode on) → copy server id, and paste it here.
// commands registered to one server show up instantly; global ones can lag.
export const GUILD_ID = '1578607487001829427'; // Flexipop's Mainframe

// the bot only answers me; anyone else gets this
export const NOT_YOU = 'This bot only takes commands from Chris.';

// /status lists the newest run of each collector, newest first
export const STATUS_COLLECTORS = ['played', 'sessions', 'wished', 'watched', 'saved', 'listened', 'solved', 'code', 'wrap', 'commands'];

// re-send the command list to discord once a day, eastern time (12:50 am),
// so a new or renamed command shows up by the next morning
export const SYNC_HOUR = 0;
export const SYNC_MINUTE = 50;
