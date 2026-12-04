/*
  how i'd build this: each project is one markdown file, and this schema is
  the contract its frontmatter must meet. a typo like `caseStudy: "yes"`
  fails the build instead of quietly breaking a page.
  from scratch you'd read a folder of files and validate each object by hand;
  astro's content collections do the reading, zod does the validating.
*/
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(), // one line for the selected work row
    stack: z.array(z.string()),
    year: z.string(),
    order: z.number(), // position in the list
    caseStudy: z.boolean().default(false),
    // a case study still being written: built in `npm run dev`, left out of production
    draft: z.boolean().default(false),
    liveUrl: z.string().url().optional(),
    linkLabel: z.string().optional(), // overrides "Visit the site" on the row
    launched: z.string().optional(),
    role: z.string().optional(),
    stats: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  }),
});

export const collections = { projects };
