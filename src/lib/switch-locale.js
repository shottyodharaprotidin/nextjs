import { NextResponse } from 'next/server';

const ONE_YEAR = 60 * 60 * 24 * 365;

// Home page address for each language.
export function homePath(locale) {
  return locale === 'en' ? '/en' : '/';
}

/**
 * Switch the site language: remember it in the NEXT_LOCALE cookie and send the
 * reader back to the page they were on. The home page has an address per
 * language, so a reader switching from a home page lands on the other one.
 * Only the path of the referring page is used, so this never redirects off-site.
 */
export function switchLocaleResponse(request, rawLocale) {
  const locale = rawLocale === 'en' ? 'en' : 'bn';

  let target = '/';
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const url = new URL(referer);
      target = `${url.pathname}${url.search}`;
    } catch {
      target = '/';
    }
  }

  const path = target.split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/en' || path === '/bn' || path.startsWith('/lang/')) {
    target = homePath(locale);
  }

  // A relative Location keeps the public host (behind the reverse proxy the
  // server sees its internal address).
  const res = new NextResponse(null, {
    status: 307,
    headers: { Location: target, 'Cache-Control': 'no-store' },
  });
  res.cookies.set('NEXT_LOCALE', locale, { maxAge: ONE_YEAR, path: '/', sameSite: 'lax' });
  return res;
}
