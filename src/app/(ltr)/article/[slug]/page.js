import { getArticleBySlug, getArticleBySlugPreview, getArticleSlugInLocale } from '@/services/articleService';
import { cookies, draftMode, headers } from 'next/headers';
import { permanentRedirect, redirect } from 'next/navigation';
import { getStrapiMedia } from '@/lib/strapi';
import { localizePath, normalizeLocale } from '@/lib/locale-path';
import ClientArticleDetail from '@/components/article/article-details';

// Enable ISR - cache articles for 60 seconds, then revalidate
export const revalidate = 60;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://shottyodharaprotidin.com';

// The address decides the language: /article/<slug> is Bangla and
// /en/article/<slug> English (src/proxy.js sets NEXT_LOCALE to match).
async function addressLocale() {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get('NEXT_LOCALE')?.value);
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const locale = await addressLocale();
  let articleData = null;

  try {
    articleData = await getArticleBySlug(slug, locale);
  } catch (error) {
    console.error('Error generating article metadata:', error);
  }

  if (!articleData) {
    return {
      title: 'Article Not Found',
    };
  }

  const data = articleData.attributes || articleData;
  const seo = data.seo || {};
  const metaTitle = seo.metaTitle || data.title;
  const metaDescription = seo.metaDescription || data.excerpt || '';
  const shareImage = getStrapiMedia(seo.shareImage, null) || getStrapiMedia(data.cover, null) || getStrapiMedia(null);
  const articlePath = localizePath(`/article/${slug}`, locale);

  // Tell search engines about the article's other edition, when there is one.
  const otherLocale = locale === 'en' ? 'bn' : 'en';
  const otherSlug = await getArticleSlugInLocale(data.documentId, otherLocale);
  const editions = { [locale]: articlePath };
  if (otherSlug) editions[otherLocale] = localizePath(`/article/${otherSlug}`, otherLocale);
  const languages = { 'bn-BD': editions.bn, en: editions.en };
  Object.keys(languages).forEach((k) => languages[k] === undefined && delete languages[k]);

  return {
    title: metaTitle,
    description: metaDescription,
    alternates: { canonical: articlePath, languages },
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      url: `${SITE_URL}${articlePath}`,
      siteName: 'Shottyodhara Protidin',
      type: 'article',
      images: shareImage ? [shareImage] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: metaTitle,
      description: metaDescription,
      images: shareImage ? [shareImage] : [],
    },
  };
}

const ArticleDetailPage = async ({ params, searchParams }) => {
  const { slug } = await params;
  const resolvedSearchParams = await searchParams;
  const locale = await addressLocale();

  // Parallel Data Fetching with Error Handling
  let articleData = null;
  let mostViewedResponse = { data: [] };
  let popularResponse = { data: [] };
  let globalSettingsResponse = { data: null };
  let adsResponse = { data: null };

  // Detect draft mode
  const { isEnabled } = await draftMode();

  // When in draft mode, use the locale from URL params (e.g. from preview redirect)
  // because the browser cookie might be in a different language from the article
  const previewLocale = resolvedSearchParams?.locale || locale;
  const articleFetcher = isEnabled ? getArticleBySlugPreview : getArticleBySlug;
  const fetchLocale = isEnabled ? previewLocale : locale;

  try {
    const results = await Promise.allSettled([
      articleFetcher(slug, fetchLocale),
    ]);

    articleData = results[0].status === 'fulfilled' ? results[0].value : null;
  } catch (error) {
    console.error("Error fetching article:", error);
  }

  // (Not for previews: those show the draft at the address they were opened at.)
  if (!isEnabled) {
    const otherLocale = locale === 'en' ? 'bn' : 'en';

    if (!articleData) {
      // The slug belongs to the other edition (an older link from before
      // English had its own addresses, or a link between editions): go to the
      // article's address in that edition.
      const other = await getArticleBySlug(slug, otherLocale).catch(() => null);
      if (other) permanentRedirect(localizePath(`/article/${slug}`, otherLocale));
    } else if (locale === 'bn') {
      // A reader who chose English gets the English edition when there is one.
      const preferred = (await headers()).get('x-preferred-locale');
      if (preferred === 'en') {
        const enSlug = await getArticleSlugInLocale(articleData.documentId, 'en');
        if (enSlug) redirect(localizePath(`/article/${enSlug}`, 'en'));
      }
    }
  }

  // Non-critical data (most viewed, popular, settings, ads) is fetched on the
  // client; the defaults above stay empty.

  if (!articleData) {
     // You might want to render a custom 404 component here
    return <div>Article not found</div>;
  }

  return (
    <ClientArticleDetail 
      article={articleData}
      mostViewed={mostViewedResponse?.data || []}
      popularNews={popularResponse?.data || []}
      globalSettings={globalSettingsResponse?.data}
      adsData={adsResponse?.data}
      locale={locale}
    />
  );
};


export default ArticleDetailPage;
