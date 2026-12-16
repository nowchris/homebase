---
title: Under the hood
summary: A wrapped that runs all year, with six live stats, one nightly pipeline and a Discord bot to steer it.
stack: [Astro, Svelte, Cloudflare Workers, D1, Claude Haiku]
year: '2026'
order: 1
caseStudy: true
draft: false
liveUrl: https://chris-snow.com
role: Design and development
launched: December 2026
---

## Requirements and why I built this

I always wanted a portfolio website, but I could never figure out what to showcase or how to keep it updated. Then I realized that every year I really look forward to the end-of-year wrapped stats that a lot of websites put out. Why don't I just build a website that has my statistics year-round?

My biggest requirement for this project was to utilize tools I already used on a daily basis which is why a Discord server with channels became the pseudo-CMS that can update most of the main parts of the site. 

It's my answer to the traditional resume site, where it gets boring reading case study after case study about what everyone knows and builds with. Instead of explaining those things, I'd rather show my experience building them.

Live data has always intrigued me. Even on early 2000s message boards, I had a script that displayed my last played song from Last.fm in my signature. Now that we have so much *more* access to data, I wanted something that keeps track of my stats for me, and also gives you a feel for my personality and maybe learn we have an interest in common.

## Where it all comes from

A lot of different sources run this site, and each one needed its own approach.

![Every source feeds six stat rows, which land in one D1 database that the home page reads](../../assets/work/under-the-hood/connections.svg)

**Music** comes from stats.fm, which is a lot like Last.fm. I hopped on early with the paid version, and it has my Spotify history back to 2011. While you're on the page, it checks what I'm listening to (at least for 5 minutes until it stops so a forgotten tab doesn't query an endpoint too much).

**Movies** come from Letterboxd. Its feed only reaches back a few weeks, so I exported my whole watch history once, and now the feed picks up anything new each night.

**Puzzles** are Wordle, the Mini and Krillion. The New York Times doesn't offer a way to get your results, so a GitHub worker signs in as me and reads them twice a day. Krillion I paste into Discord, since I'm already sharing my scores with friends there.

![Three bubbles over the Solved bar, showing the latest Krillion, Mini and Wordle results](../../assets/work/under-the-hood/puzzles.png)

**Videos** are a public YouTube playlist. Whatever I add to watch later shows up overnight.

**Code** comes straight from my computer. Once a day it goes through the git history in my repositories and counts what I committed.

![The Committed row with its card open, showing the number of lines changed](../../assets/work/under-the-hood/code.png)

**Games** were the interesting one, because my two sources kind of conflict. Steam only gives a lifetime total for each game, so I save it every night and do the math between days. Discord is always open when I'm playing, so every couple of minutes I ask what I'm up to, through a service called Lanyard. When they disagree, the bigger number wins.

![Steam totals and Discord sessions are merged per game, keeping the larger of the two](../../assets/work/under-the-hood/played.svg)

## Making the numbers mean something

The hard part was making mathematical sense of each day. What's worth showing? What's an average? It made me realize how much analysis goes into the wrappeds we get from big companies.

![All six home page rows, each with its number, its bar and a mark for the 60-day average](../../assets/work/under-the-hood/bars.png)

Each bar needed its own tailoring: where its data lives, how it's counted and how it's presented. For now, a bar shows how these 60 days rank against my past year, and the little line marks my 60-day average. I wanted it to be informative, but changing enough that you see something different when you come back.

## Keeping it private

I put my security hat on for this one. Keys live in Cloudflare's and GitHub's secret stores, where they're not public and can be rotated. I also didn't want to hammer anyone's servers, or accidentally share more about myself than I'd want a visitor to see.

## The fun part

I love having my own say over the colors, the fonts and the layout, going from wireframe through all the iterations. What you see today is definitely not where we had it weeks ago. By "we" I mean literally me.

Then there are the little touches. Pull past the top of the page and it snows. A snowstorm carries you between pages. There's a little skier. When a song is playing, the dot on the bar thumps like a bass drum, and when I'm in a game, a tiny asteroids ship flies around it. Catch me at the right moment and you get a different visit.

## Why snow?

It's hard to stand out among thousands of developers, especially in New York City. It was obvious to other people, maybe not to me, that my name is pretty memorable. So I played with it. The little lines at the top are things I've heard throughout my life, poking fun at my last name. People always ask if that's really my last name. Yes, it is.

The code is on [GitHub](https://github.com/nowchris/homebase).
