// Site addresses per language: Bangla pages have no prefix (/politics),
// English pages live under /en (/en/politics). Safe to use on server and client.

const NOT_PAGES = /^\/(?:_next|api|lang|bn$|uploads|assets)(?:\/|$)/;
const FILE = /\/[^/]+\.[a-z0-9]{2,5}$/i;

export function normalizeLocale(value) {
  return value === 'en' ? 'en' : 'bn';
}

// Language of an address: 'en' under /en, otherwise 'bn'.
export function pathLocale(pathname = '/') {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'bn';
}

// The address without its /en prefix: /en/politics -> /politics, /en -> /.
export function stripLocale(pathname = '/') {
  if (pathname === '/en' || pathname === '/en/') return '/';
  if (pathname.startsWith('/en/')) return pathname.slice(3);
  return pathname;
}

// The same page in the given language: localizePath('/politics', 'en') -> '/en/politics'.
// Leaves alone anything that is not a site page (other sites, files, API routes, #anchors).
export function localizePath(href, locale) {
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? '' : href.slice(cut);
  if (NOT_PAGES.test(path) || FILE.test(path)) return href;

  const base = stripLocale(path);
  if (normalizeLocale(locale) === 'en') return (base === '/' ? '/en' : `/en${base}`) + rest;
  return base + rest;
}

// Link targets may be objects ({ pathname, query }) as well as strings.
export function localizeHref(href, locale) {
  if (href && typeof href === 'object' && typeof href.pathname === 'string') {
    return { ...href, pathname: localizePath(href.pathname, locale) };
  }
  return localizePath(href, locale);
}
