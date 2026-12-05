import { NextResponse } from 'next/server';
import { localizePath, pathLocale, stripLocale } from '@/lib/locale-path';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Every page has one address per language:
 *   /politics, /article/<bangla-slug>        Bangla
 *   /en/politics, /en/article/<english-slug> English
 *
 * The address decides the language. /en/... is served by the same pages as
 * the Bangla address, with the request's NEXT_LOCALE cookie set to English so
 * the layout and pages render in English; for Bangla addresses the cookie is
 * set to Bangla. The reader's saved language (the real cookie) is passed on
 * in x-preferred-locale, and the page's address without /en in x-site-path.
 *
 * Visiting an English address saves English as the reader's language. A reader
 * whose saved language is English is sent from a Bangla address to the English
 * one; article pages decide that themselves, since an article's English
 * address has a different slug. Search engines visit without the cookie.
 */
export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const saved = request.cookies.get('NEXT_LOCALE')?.value;
  const locale = pathLocale(pathname);
  const basePath = stripLocale(pathname);

  if (locale === 'bn' && saved === 'en' && !basePath.startsWith('/article/')) {
    return redirectTo(request, `${localizePath(basePath, 'en')}${search}`);
  }

  request.cookies.set('NEXT_LOCALE', locale);
  const headers = new Headers(request.headers);
  headers.set('cookie', request.cookies.toString());
  headers.set('x-site-path', basePath);
  headers.set('x-preferred-locale', saved === 'en' || saved === 'bn' ? saved : '');

  let res;
  if (locale === 'en') {
    const url = request.nextUrl.clone();
    url.pathname = basePath;
    res = NextResponse.rewrite(url, { request: { headers } });
    if (saved !== 'en') {
      res.cookies.set('NEXT_LOCALE', 'en', { maxAge: ONE_YEAR, path: '/', sameSite: 'lax' });
    }
  } else {
    res = NextResponse.next({ request: { headers } });
  }
  return res;
}

// Next.js needs a full URL. Behind nginx, nextUrl holds the container's
// internal address, so build it from the forwarded host.
function redirectTo(request, path) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
  const proto = (request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '')).split(',')[0];
  const res = NextResponse.redirect(new URL(path, `${proto}://${host}`), 307);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export const config = {
  // Pages only: not Next.js internals, API and language-switch routes, or files.
  matcher: ['/((?!_next/|api/|lang/|bn$|uploads/|assets/|.*\\.[a-zA-Z0-9]{2,5}$).*)'],
};
