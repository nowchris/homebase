/*
  how i'd build this: the home page, the case study pages and the "next case
  study" link all need the same two answers: what order do projects go in,
  and which ones have a page? answering both here means the three can never
  disagree about it.

  from scratch you'd sort an array and filter it in each place; this is that,
  written once.
*/
import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

// drafts get a page while you're writing them locally, never on the live site
export const hasPage = (p: Project) => p.data.caseStudy && (!p.data.draft || import.meta.env.DEV);

export async function getProjects() {
  const projects = await getCollection('projects');
  return projects.sort((a, b) => a.data.order - b.data.order);
}

export async function getCaseStudies() {
  return (await getProjects()).filter(hasPage);
}
