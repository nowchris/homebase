---
title: newschool.edu
summary: Moved the university's main site to Optimizely SaaS on Vercel, checking parity page by page.
stack: [Optimizely SaaS CMS, Vercel, Cloudflare, Node, Express, Playwright]
year: '2026'
order: 1
caseStudy: true
draft: true
liveUrl: https://www.newschool.edu
role: Web infrastructure and front end
launched: August 31, 2026
stats:
  - value: '~2,000'
    label: program URLs matched to their new pages
  - value: Aug 31
    label: cutover day, DNS and all
---

<!--
  draft from the design canvas. rewrite it in your words, then delete
  `draft: true` above to publish it. until then it only shows in npm run dev.

  each "## heading" starts a section: heading on the left, writing on the
  right. screenshots go in src/assets/work/newschool-edu/ and in here as
  ![what the screenshot shows](../../assets/work/newschool-edu/homepages.png)
-->

## The problem

The university's main site ran on Ektron, a CMS long past its prime, with pieces like an AngularJS faculty directory bolted on over the years. The move to Optimizely SaaS on Vercel meant every page, link and quirk had to land somewhere on the new site.

## Matching every page

Program pages were the riskiest part. I reconciled about 2,000 program URLs across several spreadsheets against the CMS export, using fuzzy matching for near misses and filling the last gaps by hand.

## Proving parity

"Looks the same" isn't a test, so I built one. Site-compare is a small Node, Express and Playwright tool that loads a page on both sites and scores how closely they match. A separate navigation audit diffs the live menus against the old site's markup.

## Launch day

The cutover on August 31 came down to sequencing DNS and Cloudflare changes so the old site handed off cleanly to the new one.

## Since launch

Parity audits are ongoing, alongside front-end fixes: degree designations on program headings, hiding empty search cards, and repairing broken images in the email signature generator.
