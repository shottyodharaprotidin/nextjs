import { NextResponse } from 'next/server';
import { localizePath, normalizeLocale, stripLocale } from '@/lib/locale-path';
import { articlePathInLocale } from '@/services/articleService';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Switch the site language: remember it in the NEXT_LOCALE cookie and send the
 * reader to the same page in that language (/politics <-> /en/politics). An
 * article's other edition has its own slug; when there is none, the reader
 * stays on the article they were reading. Only the path of the referring page
 * is used, so this never redirects off-site.
 */
export async function switchLocaleResponse(request, rawLocale) {
  const locale = normalizeLocale(rawLocale);

  let path = '/';
  let query = '';
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const url = new URL(referer);
      path = url.pathname;
      query = url.search;
    } catch {
      path = '/';
    }
  }

  let base = stripLocale(path.replace(/\/+$/, '') || '/');
  if (base === '/bn' || base.startsWith('/lang/')) base = '/';

  let target = localizePath(base, locale);
  const article = base.match(/^\/article\/([^/]+)$/);
  if (article) {
    const translated = await articlePathInLocale(decodeURIComponent(article[1]), locale).catch(() => null);
    target = translated ? localizePath(translated, locale) : path;
  }

  // A relative Location keeps the public host (behind the reverse proxy the
  // server sees its internal address).
  const res = new NextResponse(null, {
    status: 307,
    headers: { Location: `${target}${query}`, 'Cache-Control': 'no-store' },
  });
  res.cookies.set('NEXT_LOCALE', locale, { maxAge: ONE_YEAR, path: '/', sameSite: 'lax' });
  return res;
}
