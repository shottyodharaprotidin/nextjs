import { timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { after } from 'next/server';
import { localizePath } from '@/lib/locale-path';

/**
 * On-demand cache refresh, called by a Strapi webhook when content is
 * published, unpublished or deleted. Without this, new posts only appear once
 * the time-based caches (home data, Strapi fetches, ISR pages) expire.
 *
 *   POST /api/revalidate
 *   x-revalidate-secret: <REVALIDATE_SECRET>
 *   body: Strapi webhook payload ({ event, model, entry })
 */

const WARM_PATHS = ['/'];
const WARM_LOCALES = ['bn', 'en'];

function secretMatches(given) {
  const expected = process.env.REVALIDATE_SECRET;
  if (!expected || !given) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request) {
  if (!secretMatches(request.headers.get('x-revalidate-secret'))) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  let payload = {};
  try {
    payload = await request.json();
  } catch {
    // An empty body still means "refresh everything".
  }

  // Every Strapi fetch is tagged 'strapi' (see lib/strapi.js), as are the
  // cached home and header data. Expire them now, not stale-while-revalidate.
  revalidateTag('strapi', { expire: 0 });
  // Article, category and tag pages are ISR pages: drop their cached HTML too.
  revalidatePath('/', 'layout');

  // Rebuild the home page in the background, so the first visitor after a
  // publish doesn't wait for ~20 CMS requests.
  after(async () => {
    const port = process.env.PORT || 3000;
    for (const path of WARM_PATHS) {
      for (const locale of WARM_LOCALES) {
        try {
          // English pages live under /en (Bangla addresses redirect English readers there).
          const url = localizePath(path, locale);
          await fetch(`http://127.0.0.1:${port}${url}`, {
            headers: { cookie: `NEXT_LOCALE=${locale}` },
            cache: 'no-store',
          });
        } catch {
          // Warming is best-effort.
        }
      }
    }
  });

  return Response.json({
    ok: true,
    event: payload?.event || null,
    model: payload?.model || null,
    revalidatedAt: new Date().toISOString(),
  });
}
