import { NextResponse } from 'next/server';

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * The home page has one address per language:
 *   /    Bangla home page
 *   /en  English home page
 *
 * /en is served by the same page as /, with the request's NEXT_LOCALE cookie
 * set to English so the layout, header and page all render in English. The
 * visit also stores English as the reader's language.
 *
 * A reader whose saved language is English is sent from / to /en, so each
 * address always shows one language (search engines visit without the cookie
 * and get Bangla at /).
 */
export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const saved = request.cookies.get('NEXT_LOCALE')?.value;

  if (pathname === '/en' || pathname === '/en/') {
    const url = request.nextUrl.clone();
    url.pathname = '/';

    request.cookies.set('NEXT_LOCALE', 'en');
    const headers = new Headers(request.headers);
    headers.set('cookie', request.cookies.toString());

    const res = NextResponse.rewrite(url, { request: { headers } });
    if (saved !== 'en') {
      res.cookies.set('NEXT_LOCALE', 'en', { maxAge: ONE_YEAR, path: '/', sameSite: 'lax' });
    }
    return res;
  }

  if (pathname === '/' && saved === 'en') {
    // Built from the forwarded host: behind nginx, nextUrl holds the
    // container's internal address.
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
    const proto = (request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '')).split(',')[0];
    const res = NextResponse.redirect(new URL(`/en${search}`, `${proto}://${host}`), 307);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/en', '/en/'],
};
