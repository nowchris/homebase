/*
  how i'd build this: "currently brewing" is just the newest row in brews.
  a missing table or an empty one means the aside doesn't render.
*/
export interface Brew {
  bean: string;
  roaster: string | null;
  origin: string | null;
  notes: string | null;
}

export async function currentBrew(db: D1Database): Promise<Brew | null> {
  try {
    return await db.prepare('SELECT bean, roaster, origin, notes FROM brews ORDER BY started_at DESC LIMIT 1').first<Brew>();
  } catch {
    return null;
  }
}
