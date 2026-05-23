const STRAPI_URL = process.env.STRAPI_URL || process.env.NEXT_PUBLIC_STRAPI_URL || 'https://app.shottyodharaprotidin.com';
const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN;
const STRAPI_TIMEOUT_MS = Number(process.env.STRAPI_TIMEOUT_MS || 20000);

/**
 * Allowlist of paths that the browser may write to via this proxy.
 * Each entry is a regex tested against the joined path (no leading slash).
 * GET and HEAD are always allowed — only non-idempotent methods are restricted.
 */
const WRITE_ALLOWLIST = [
  // Comments: POST /public-comments/<documentId>
  { method: 'POST', pattern: /^public-comments\/[^/]+$/ },
  // Share counts
  { method: 'POST', pattern: /^share-counts\/(?:increment|decrement)$/ },
  // Newsletter subscription
  { method: 'POST', pattern: /^newsletters\/subscribe$/ },
  // Poll voting: PUT /polls/<id>/vote
  { method: 'PUT',  pattern: /^polls\/[^/]+\/vote$/ },
];

function isWriteAllowed(method, joinedPath) {
  if (method === 'GET' || method === 'HEAD') return true;
  return WRITE_ALLOWLIST.some(
    (rule) => rule.method === method && rule.pattern.test(joinedPath)
  );
}

async function proxyToStrapi(request, { params }) {
  const resolvedParams = await params;
  const pathSegments = resolvedParams?.path || [];

  // Block path traversal attempts
  if (pathSegments.some((s) => s.includes('..') || s.includes('%2e') || s.includes('%2E'))) {
    return new Response(JSON.stringify({ error: { message: 'Invalid path' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const joinedPath = pathSegments.join('/');

  // Enforce write method allowlist
  if (!isWriteAllowed(request.method, joinedPath)) {
    return new Response(JSON.stringify({ error: { message: 'Method not allowed' } }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'GET, HEAD' },
    });
  }

  const targetUrl = new URL(`${STRAPI_URL}/api/${joinedPath}`);

  const incomingUrl = new URL(request.url);
  incomingUrl.searchParams.forEach((value, key) => {
    targetUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  const contentType = request.headers.get('content-type');

  if (contentType) {
    headers.set('Content-Type', contentType);
  }

  if (STRAPI_API_TOKEN) {
    headers.set('Authorization', `Bearer ${STRAPI_API_TOKEN}`);
  }

  const requestBody = request.method === 'GET' || request.method === 'HEAD'
    ? undefined
    : await request.text();

  const isGetRequest = request.method === 'GET' || request.method === 'HEAD';

  const requestInit = {
    method: request.method,
    headers,
    // Allow Next.js to cache GET responses for 60s server-side
    ...(isGetRequest ? { next: { revalidate: 60 } } : { cache: 'no-store' }),
  };

  if (requestBody !== undefined) {
    requestInit.body = requestBody;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STRAPI_TIMEOUT_MS);
  requestInit.signal = controller.signal;

  let strapiResponse;
  try {
    strapiResponse = await fetch(targetUrl.toString(), requestInit);
  } catch (error) {
    if (error?.name === 'AbortError') {
      return new Response(JSON.stringify({ error: { message: 'Upstream Strapi timeout' } }), {
        status: 504,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: { message: 'Upstream Strapi request failed' } }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  } finally {
    clearTimeout(timeout);
  }

  if (strapiResponse.status === 401 && STRAPI_API_TOKEN) {
    const retryHeaders = new Headers(headers);
    retryHeaders.delete('Authorization');

    const retryInit = {
      ...requestInit,
      headers: retryHeaders,
    };

    strapiResponse = await fetch(targetUrl.toString(), retryInit);
  }
  const responseText = await strapiResponse.text();
  const responseContentType = strapiResponse.headers.get('content-type') || 'application/json';

  const responseHeaders = {
    'Content-Type': responseContentType,
    // Cache GET responses in the browser for 60s, allow stale for 30s
    ...(isGetRequest && strapiResponse.status === 200
      ? { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=30' }
      : {}),
  };

  return new Response(responseText, {
    status: strapiResponse.status,
    headers: responseHeaders,
  });
}

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  return proxyToStrapi(request, context);
}

export async function POST(request, context) {
  return proxyToStrapi(request, context);
}

export async function PUT(request, context) {
  return proxyToStrapi(request, context);
}

export async function PATCH(request, context) {
  return proxyToStrapi(request, context);
}

export async function DELETE(request, context) {
  return proxyToStrapi(request, context);
}
