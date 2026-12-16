---
title: Under the hood
summary: A wrapped that runs all year, with six live stats, one nightly pipeline and a Discord bot to steer it.
stack: [Astro, Svelte, Cloudflare Workers, D1, Claude Haiku]
year: '2026'
order: 4
caseStudy: true
draft: true
liveUrl: https://chris-snow.com
role: Design and development
launched: December 2026
---

## Why I built it

Every December I look forward to the wrappeds, and the only thing I don't like is that they show up once a year. I wanted one that never stops.

It's also my answer to the flat resume. Instead of a list of what I say I can do, here's something that runs.

## How it connects

Six rows, each showing my last 60 days. A single cron trigger fires every minute and asks each collector whether it's due. Every run goes in a logbook, and one failure never stops the others.

![Every source feeds six stat rows, which land in one D1 database that the home page reads](../../assets/work/under-the-hood/connections.svg)

Each source has its quirk. stats.fm's count lags, so the newest songs are added from its live list. Letterboxd's feed only reaches back a few weeks, so older films came from an export. NYT needs a login, so a GitHub Action reads it and the cookie never touches the site. Most of my repositories are private to work, so my laptop counts its own commits and uploads only the totals. And I run the rest from Discord: paste a Krillion score, log a new bag of coffee or check that everything's still collecting.

## Two sources, one number

Steam only knows lifetime playtime and misses anything outside it. Discord sees games from anywhere, but only while I'm checking. So both get a say.

![Steam totals and Discord sessions are merged per game, keeping the larger of the two](../../assets/work/under-the-hood/played.svg)

If Discord goes quiet and the game is gone when it returns, the session ends where it was last seen, so an outage can't become a nine-hour session.

## Reading the bars

![The home page rows for songs, films and hours played, each with its number, bar and a few words comparing it](../../assets/work/under-the-hood/bars.png)

Each bar ranks these 60 days against my past year of 60-day stretches, so a bar of songs reads the same as a bar of films. A full bar is my busiest stretch, and the tick is where I stood a week ago. A stat that's too new to rank says when tracking began instead.

## A model, with a checker

Every Sunday night, Claude Haiku turns the week into a few superlatives, like "My music mood was hyperpop." Every name and number is checked before I see it, and for now the results stay in Discord.

![Facts go to Claude Haiku, then a checker; failures go back, and passing drafts wait in Discord for approval](../../assets/work/under-the-hood/wrap.svg)

## The small stuff

A skier slaloms down the page as you scroll. Pull past the top and it snows. The coffee cup steams, days run on New York time, motion respects your settings and no number on the page is a placeholder.

The code is on [GitHub](https://github.com/nowchris/homebase).
