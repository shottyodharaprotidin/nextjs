// Public Strapi origin: used for anything the browser loads (media URLs).
const STRAPI_URL = process.env.NEXT_PUBLIC_STRAPI_URL || 'https://app.shottyodharaprotidin.com';
// Server-side API calls go straight to Strapi when STRAPI_URL is set (in Docker:
// http://strapi:1337), skipping the Cloudflare round trip (~4x faster). Not
// exposed to the browser, so client code falls back to the public URL.
const STRAPI_SERVER_URL = process.env.STRAPI_URL || STRAPI_URL;
const SERVER_API_TOKEN = process.env.STRAPI_API_TOKEN;
const DEFAULT_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS || 8000);
const DEFAULT_REVALIDATE_SECONDS = Number(process.env.NEXT_PUBLIC_STRAPI_REVALIDATE_SECONDS || 120);

// Canonical public site URL — always use this (never window.location) for share
// links, canonical tags, or anything a social crawler needs to fetch, since
// window.location reflects whatever host is actually serving the page
// (localhost, a staging domain, a preview deploy) which crawlers can't reach.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://shottyodharaprotidin.com';

function withStrapiBaseUrl(url) {
  if (!url) return null;
  return url.startsWith('http') ? url : `${STRAPI_URL}${url}`;
}

function normalizeStrapiMedia(media) {
  if (!media) return null;
  if (media.data?.attributes) return media.data.attributes;
  if (media.data) return media.data;
  return media;
}

function pickPreferredFormat(media, preferredFormats = []) {
  const normalizedMedia = normalizeStrapiMedia(media);
  const formats = normalizedMedia?.formats || {};
  const requestedFormats = Array.isArray(preferredFormats)
    ? preferredFormats
    : [preferredFormats].filter(Boolean);

  for (const formatName of requestedFormats) {
    const format = formats?.[formatName];
    if (format?.url) {
      return format;
    }
  }

  return normalizedMedia;
}

function buildStrapiCacheTags(path) {
  const normalizedPath = String(path || '').split('?')[0].replace(/^\//, '');
  const resource = normalizedPath.split('/')[0] || 'root';
  return ['strapi', `strapi:${resource}`];
}

/**
 * Helper to make requests to Strapi API
 */
export async function fetchAPI(path, options = {}) {
  const isServer = typeof window === 'undefined';
  const { silent, timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
  const timeoutController = externalSignal ? null : new AbortController();
  const signal = externalSignal || timeoutController?.signal;
  const timeoutId = timeoutController
    ? setTimeout(() => timeoutController.abort(), timeoutMs)
    : null;

  const requestUrl = isServer
    ? `${STRAPI_SERVER_URL}/api${path}`
    : `/api/strapi${path}`;

  const requestMethod = String(fetchOptions.method || 'GET').toUpperCase();
  const shouldApplyServerCache = isServer && (requestMethod === 'GET' || requestMethod === 'HEAD') && !fetchOptions.cache && !fetchOptions.next;

  const buildRequestOptions = (includeAuth = true) => {
    const headers = {
      'Content-Type': 'application/json',
      ...(isServer ? { 'Connection': 'keep-alive' } : {}),
      ...(fetchOptions.headers || {}),
    };

    if (isServer && SERVER_API_TOKEN && includeAuth) {
      headers.Authorization = `Bearer ${SERVER_API_TOKEN}`;
    }

    return {
      ...fetchOptions,
      headers,
      signal,
      ...(shouldApplyServerCache ? {
        next: {
          revalidate: DEFAULT_REVALIDATE_SECONDS,
          tags: buildStrapiCacheTags(path),
        },
      } : {}),
    };
  };
  
  try {
    let response = await fetch(requestUrl, buildRequestOptions(true));

    if (
      response.status === 401 &&
      isServer &&
      SERVER_API_TOKEN
    ) {
      if (!silent) {
        console.warn('Strapi API returned 401 with token; retrying without Authorization header.');
      }
      response = await fetch(requestUrl, buildRequestOptions(false));
    }
    
    if (!response.ok) {
      if (!silent) {
        console.warn(`Strapi API Error: ${response.status} ${response.statusText}`);
      }
      const error = new Error(`Failed to fetch from Strapi: ${response.statusText}`);
      error.status = response.status;
      error.statusText = response.statusText;
      error.url = requestUrl;
      throw error;
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error(`Strapi request timeout after ${timeoutMs}ms`);
      timeoutError.status = 408;
      timeoutError.statusText = 'Request Timeout';
      timeoutError.url = requestUrl;
      if (!silent) {
        console.warn('Strapi fetch timeout:', timeoutError);
      }
      throw timeoutError;
    }

    if (!silent) {
      console.warn('Strapi fetch error:', error);
    }
    throw error;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Helper to get image URL from Strapi media
 * Supports both Strapi 4 (with .data.attributes) and Strapi 5 (flat structure)
 */
export function getStrapiMedia(media, fallback = '/default.jpg', preferredFormats = []) {
  const selectedMedia = pickPreferredFormat(media, preferredFormats);
  const url = withStrapiBaseUrl(selectedMedia?.url);
  return url || fallback;
}

// Helper to convert English digits to Bengali
export const toBengaliNumber = (num) => {
  if (num === null || num === undefined) return '';
  const englishToBengali = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯'
  };
  return String(num).replace(/[0-9]/g, (digit) => englishToBengali[digit] || digit);
};

export function getStrapiLocale(locale) {
  const mapping = {
    'bn': 'bn-BD',
    'en': 'en'
  };
  return mapping[locale] || locale;
}

/**
 * Format Strapi date to readable format
 * Supports 'bn' (Bengali) and 'en' (English)
 */
export function formatDate(dateString, localeArg, includeBanglaDate = false) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '';
  const locale = localeArg || 'bn';

  const options = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  
  if (locale === 'en') {
    return date.toLocaleDateString('en-US', options);
  }

  // Bengali locale
  const formattedGregorian = date.toLocaleDateString('bn-BD', options);
  const gregorianParts = formattedGregorian.split(', ');
  const weekday = gregorianParts.length > 1 ? gregorianParts[0] : '';
  const datePart = gregorianParts.length > 1 ? gregorianParts.slice(1).join(' ') : formattedGregorian;
  
  // Convert to Bengali Date only if requested
  if (includeBanglaDate) {
    try {
      const { BanglaDateConverter } = require('bangla-date-converter');
      const converter = new BanglaDateConverter(date);
      const banglaDate = converter.format('DD MMMM YYYY').replace(',', '');
      
      const finalDateStr = `${weekday}, ${datePart}, ${banglaDate}`;
      return toBengaliNumber(finalDateStr);
    } catch (err) {
      console.error('Error formatting bangla date:', err);
      // Fallback
    }
  }

  // Without bangla date
  const finalDateStr = `${weekday}, ${datePart}`;
  return locale === 'bn' ? toBengaliNumber(finalDateStr) : finalDateStr;
}
