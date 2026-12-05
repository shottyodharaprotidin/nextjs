import '@fortawesome/fontawesome-free/css/all.min.css';
import "@icon/themify-icons/themify-icons.css"
import './globals.css'

import { cookies, headers } from 'next/headers';
import { localizePath } from '@/lib/locale-path';
import { unstable_cache } from 'next/cache';
import ImportJs from '@/components/ltr/import-js/import-js';
import Providers from './theme-providers';
import { getGlobalSettings } from '@/services/globalService';
import { getStrapiMedia } from '@/lib/strapi';
import { getHeaderInitialData } from '@/lib/header-initial-data';

// Cache metadata for 5 minutes — avoids a Strapi hit on every page request
const getCachedMetadata = unstable_cache(
  async (locale) => getGlobalSettings(locale),
  ['layout-metadata-by-locale'],
  { revalidate: 300, tags: ['strapi:global'] }
);

// The page's canonical address and its other-language twin (src/proxy.js
// passes the address without /en). Article pages set their own, since an
// article's English address has a different slug.
async function pageAlternates(locale) {
  const basePath = (await headers()).get('x-site-path');
  if (!basePath) return undefined;
  return {
    canonical: localizePath(basePath, locale),
    languages: { 'bn-BD': basePath, en: localizePath(basePath, 'en'), 'x-default': basePath },
  };
}

export async function generateMetadata() {
  // Site title and description in the visitor's language (Bangla or English).
  const locale = normalizeLocale((await cookies()).get('NEXT_LOCALE')?.value);
  try {
    const globalRes = await getCachedMetadata(locale);
    // Strapi v5 flat structure: fields are directly on data, no .attributes wrapper
    const attrs = globalRes?.data?.attributes || globalRes?.data || {};
    const seo = attrs.defaultSeo || {};
    
    const faviconUrl = getStrapiMedia(attrs.favicon, null);

    const defaultIcons = {
      icon: [
        { url: '/favicon.ico?v=5' },
        { url: '/favicon-16x16.png?v=5', sizes: '16x16', type: 'image/png' },
        { url: '/favicon-32x32.png?v=5', sizes: '32x32', type: 'image/png' },
      ],
      apple: ['/apple-touch-icon.png?v=5'],
      shortcut: ['/favicon.ico?v=5']
    };

    const metaImage = getStrapiMedia(seo.metaImage || seo.shareImage);

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://shottyodharaprotidin.com';

    return {
      metadataBase: new URL(siteUrl),
      alternates: await pageAlternates(locale),
      title: attrs.siteName || seo.metaTitle || 'Shottyodhara Protidin',
      description: seo.metaDescription || attrs.siteDescription || 'সত্যধারা প্রতিদিন - সত্যের সন্ধানে সর্বদা',
      keywords: seo.keywords || 'news, portal, bangladesh, update',
      icons: faviconUrl ? {
        icon: [{ url: faviconUrl }],
        shortcut: [faviconUrl],
        apple: [faviconUrl]
      } : defaultIcons,
      openGraph: {
        title: attrs.siteName || seo.metaTitle || 'Shottyodhara Protidin',
        description: seo.metaDescription || attrs.siteDescription || 'সত্যধারা প্রতিদিন - সত্যের সন্ধানে সর্বদা',
        images: metaImage ? [{ url: metaImage }] : [],
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: attrs.siteName || seo.metaTitle || 'Shottyodhara Protidin',
        description: seo.metaDescription || attrs.siteDescription || 'সত্যধারা প্রতিদিন - সত্যের সন্ধানে সর্বদা',
        images: metaImage ? [metaImage] : [],
      }
    };
  } catch (error) {
    return {
      title: 'Shottyodhara Protidin',
      description: 'সত্যধারা প্রতিদিন - সত্যের সন্ধানে সর্বদা',
      icons: {
        icon: [
          { url: '/favicon.ico?v=5' },
          { url: '/favicon-16x16.png?v=5', sizes: '16x16', type: 'image/png' },
          { url: '/favicon-32x32.png?v=5', sizes: '32x32', type: 'image/png' },
        ],
        apple: ['/apple-touch-icon.png?v=5'],
        shortcut: ['/favicon.ico?v=5']
      }
    };
  }
}

function normalizeLocale(value) {
  return value === 'en' ? 'en' : 'bn';
}

const strapiOrigin = process.env.NEXT_PUBLIC_STRAPI_URL || 'https://app.shottyodharaprotidin.com';

export default async function RootLayout({ children }) {
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(cookieStore.get('NEXT_LOCALE')?.value);
  const initialHeaderData = await getHeaderInitialData(initialLocale);
  const rawTheme = cookieStore.get('theme')?.value;
  const initialTheme = (rawTheme === 'light' || rawTheme === 'skin-dark') ? rawTheme : 'light';

  return (
    <html lang={initialLocale} data-theme={initialTheme} suppressHydrationWarning>
      <head>
        {/* Preconnect to Strapi so image/API requests skip DNS+TCP handshake */}
        <link rel="preconnect" href={strapiOrigin} />
        <link rel="dns-prefetch" href={strapiOrigin} />
      </head>
      <body className={`locale-${initialLocale}`} suppressHydrationWarning>
        <ImportJs />
        <Providers initialLocale={initialLocale} initialHeaderData={initialHeaderData}>  
          {children}
        </Providers>
      </body>
    </html>
  )
}
