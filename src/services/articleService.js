
import { fetchAPI, getStrapiLocale } from '@/lib/strapi';

export async function getArticles(params = {}, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const defaultParams = {
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    sort: ['createdAt:desc'],
    locale: strapiLocale,
  };

  const queryParams = new URLSearchParams({
    ...defaultParams,
    ...params,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}

export async function getArticleBySlug(slug, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[slug][$eq]': slug,
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    'populate[3]': 'tags',
    'populate[4]': 'seo.shareImage',
    'locale': strapiLocale,
  });
  const data = await fetchAPI(`/articles?${queryParams}`);
  return data?.data?.[0] || null;
}

// Slug of the published edition of an article in another language, or null
// when it has not been published in that language.
export async function getArticleSlugInLocale(documentId, locale = 'bn') {
  if (!documentId) return null;
  const queryParams = new URLSearchParams({
    'filters[documentId][$eq]': documentId,
    'fields[0]': 'slug',
    'locale': getStrapiLocale(locale),
  });
  try {
    const data = await fetchAPI(`/articles?${queryParams}`, { silent: true });
    return data?.data?.[0]?.slug || null;
  } catch {
    return null;
  }
}

// The address of an article in the given language: the same article's own
// slug in that edition, or null when that edition doesn't exist.
export async function articlePathInLocale(slug, locale) {
  const target = locale === 'en' ? 'en' : 'bn';
  const other = target === 'en' ? 'bn' : 'en';
  const inTarget = await getArticleBySlug(slug, target).catch(() => null);
  if (inTarget) return `/article/${slug}`;
  const inOther = await getArticleBySlug(slug, other).catch(() => null);
  const translated = await getArticleSlugInLocale(inOther?.documentId, target);
  return translated ? `/article/${translated}` : null;
}

export async function getArticleBySlugPreview(slug, locale = 'bn-BD') {
  const strapiLocale = getStrapiLocale(locale) || locale;
  const queryParams = new URLSearchParams({
    'filters[slug][$eq]': slug,
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    'populate[3]': 'tags',
    'populate[4]': 'seo.shareImage',
    'locale': strapiLocale,
    'status': 'draft',
  });
  const url = `/articles?${queryParams}`;
  try {
    const data = await fetchAPI(url);
    return data?.data?.[0] || null;
  } catch (e) {
    return null;
  }
}

export async function getArticleByDocumentIdPreview(documentId, locale) {
  // getStrapiLocale maps 'bn' -> 'bn-BD'. Passing 'bn-BD' directly falls through unchanged.
  const strapiLocale = locale ? (getStrapiLocale(locale) || locale) : null;
  // Strapi v5 uses status=draft
  const queryParams = new URLSearchParams({
    'filters[documentId][$eq]': documentId,
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    'populate[3]': 'tags',
    'populate[4]': 'seo.shareImage',
    'status': 'draft',
  });
  if (strapiLocale) {
    queryParams.append('locale', strapiLocale);
  }
  const url = `/articles?${queryParams}`;
  try {
      const data = await fetchAPI(url);
      return data?.data?.[0] || null;
  } catch (e) {
      return null;
  }
}


export async function getLatestArticles(page = 1, limit = 5, locale = 'bn', options = {}) {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'fields[0]': 'title',
    'fields[1]': 'slug',
    'fields[2]': 'excerpt',
    'fields[3]': 'publishedAt',
    'fields[4]': 'createdAt',
    'fields[5]': 'videoUrl',
    'fields[6]': 'isRecentReview',
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    'pagination[page]': page,
    'pagination[pageSize]': limit,
    'sort': 'createdAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`, options);
}

export async function getRelatedArticles(categorySlug, currentArticleId, limit = 4, locale = 'bn') {
    const strapiLocale = getStrapiLocale(locale);
    const queryParams = new URLSearchParams({
        'filters[category][slug][$eq]': categorySlug,
        'filters[id][$ne]': currentArticleId,
        'populate': 'cover',
        'pagination[limit]': limit,
        // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
        'pagination[withCount]': 'false',
        'sort': 'publishedAt:desc',
        'locale': strapiLocale
    });
    return await fetchAPI(`/articles?${queryParams}`);
}

// Editors place articles in homepage sections (সম্পাদকের পছন্দ, শীর্ষ সংবাদ …)
// on the Bangla edition. The English edition shows the same picks in the same
// order: it reads the Bangla list and loads the English version of each
// article. English-only articles with old section flags no longer take those
// places. A pick with no English version yet is skipped, and the list is topped
// up from the English edition's own picks so a section never ends up empty.
const BN = getStrapiLocale('bn');
const isFlagFilter = (key) => /^filters\[is[A-Z]\w*\]/.test(key);

async function fetchSectionList(params, limit, locale, fetchOptions) {
  const strapiLocale = getStrapiLocale(locale);
  const own = () => fetchAPI(`/articles?${new URLSearchParams({ ...params, locale: strapiLocale })}`, fetchOptions);
  if (strapiLocale === BN) return own();

  // 1. Bangla picks, in order (ids only)
  const bnQuery = { 'fields[0]': 'documentId', locale: BN };
  for (const [k, v] of Object.entries(params)) {
    if (k.startsWith('filters[') || k === 'sort' || k.startsWith('pagination[')) bnQuery[k] = v;
  }
  const bn = await fetchAPI(`/articles?${new URLSearchParams(bnQuery)}`, fetchOptions).catch(() => null);
  const ids = (bn?.data || []).map((a) => a.documentId).filter(Boolean);

  // 2. Their English versions, kept in Bangla order
  let picked = [];
  if (ids.length) {
    const enQuery = { ...params, locale: strapiLocale, 'pagination[limit]': ids.length };
    for (const k of Object.keys(enQuery)) if (isFlagFilter(k)) delete enQuery[k];
    delete enQuery.sort;
    ids.forEach((id, i) => { enQuery[`filters[documentId][$in][${i}]`] = id; });
    const en = await fetchAPI(`/articles?${new URLSearchParams(enQuery)}`, fetchOptions).catch(() => null);
    const byId = new Map((en?.data || []).map((a) => [a.documentId, a]));
    picked = ids.map((id) => byId.get(id)).filter(Boolean);
  }
  if (picked.length >= limit) return { data: picked.slice(0, limit), meta: {} };

  // 3. Top up from the English edition's own picks
  const extra = await own().catch(() => null);
  const have = new Set(picked.map((a) => a.documentId));
  for (const a of extra?.data || []) {
    if (picked.length >= limit) break;
    if (!have.has(a.documentId)) picked.push(a);
  }
  return { data: picked, meta: {} };
}

// Helper: create a section query function that filters by a boolean flag
// 'fields' limits which scalar fields Strapi returns — omits heavy 'content' field on listing pages
function createSectionFetcher(flagName, defaultLimit = 10) {
  return async function(limit = defaultLimit, locale = 'bn') {
    try {
      const params = {
        [`filters[${flagName}][$eq]`]: 'true',
        'fields[0]': 'title',
        'fields[1]': 'slug',
        'fields[2]': 'excerpt',
        'fields[3]': 'publishedAt',
        'fields[4]': 'createdAt',
        'fields[5]': 'videoUrl',
        'fields[6]': 'isRecentReview',
        'populate[0]': 'cover',
        'populate[1]': 'author',
        'populate[2]': 'category',
        'pagination[limit]': limit,
        // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
        'pagination[withCount]': 'false',
        'sort': 'createdAt:desc',
      };

      return await fetchSectionList(params, limit, locale, { silent: true });
    } catch (error) {
      return { data: [] };
    }
  };
}

// Section-specific article fetchers
export const getTopNewsArticles = createSectionFetcher('isTopNews', 5);
export const getHeadlineArticles = createSectionFetcher('isHeadline', 15);
export const getTopSliderArticles = createSectionFetcher('isTopSlider', 10);
export const getMiddleSliderArticles = createSectionFetcher('isMiddleSlider', 10);
export const getMostReadArticles = createSectionFetcher('isMostRead', 10);
export const getPopularNewsArticles = createSectionFetcher('isPopularNews', 10);
export const getTechInnovationArticles = createSectionFetcher('isTechInnovation', 4);
export const getEditorChoiceArticles = createSectionFetcher('isEditorsChoice', 5);
export const getRecentPostArticles = createSectionFetcher('isRecentPost', 20);
export function selectRecentReviewArticles(articles = [], limit = 7) {
  const normalizedArticles = Array.isArray(articles) ? articles : [];
  const hasReviewFlag = normalizedArticles.some((article) => {
    const articleData = article?.attributes || article || {};
    return Object.hasOwn(articleData, 'isRecentReview');
  });

  if (!hasReviewFlag) {
    return normalizedArticles.slice(0, limit);
  }

  const filtered = normalizedArticles
    .filter((article) => {
      const articleData = article?.attributes || article || {};
      return articleData.isRecentReview;
    })
    .slice(0, limit);

  // If the field exists but no items are flagged true, don't leave the panel empty.
  return filtered.length > 0 ? filtered : normalizedArticles.slice(0, limit);
}

export async function getRecentReviewArticles(limit = 7, locale = 'bn') {
  try {
    const response = await getLatestArticles(1, Math.max(limit * 3, limit), locale);
    const articles = Array.isArray(response?.data) ? response.data : [];

    return {
      ...response,
      data: selectRecentReviewArticles(articles, limit),
    };
  } catch (error) {
    return getLatestArticles(1, limit, locale);
  }
}
export const getAboutPageArticles = createSectionFetcher('isAboutPage', 4);

// Keep old names as aliases for backward compatibility
export const getFeaturedArticles = getTopSliderArticles;
export const getSliderArticles = getTopSliderArticles;
export const getTrendingNews = getHeadlineArticles;
export const getPopularArticles = getPopularNewsArticles;
export const getMostViewedArticles = getMostReadArticles;
export const getReviewArticles = getRecentReviewArticles;
export const getEditorPicks = getEditorChoiceArticles;

// Category-filtered section fetchers for sidebar
function createCategorySectionFetcher(flagName, defaultLimit = 10) {
  return async function(categorySlug, limit = defaultLimit, locale = 'bn') {
    try {
      const params = {
        [`filters[${flagName}][$eq]`]: 'true',
        'filters[category][slug][$eq]': categorySlug,
        // Category sidebar lists render only title, link and date — no images
        // or relations, so don't fetch them.
        'fields[0]': 'title',
        'fields[1]': 'slug',
        'fields[2]': 'publishedAt',
        'fields[3]': 'createdAt',
        'pagination[limit]': limit,
        // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
        'pagination[withCount]': 'false',
        'sort': 'createdAt:desc',
      };
      return await fetchSectionList(params, limit, locale);
    } catch (error) {
      return { data: [] };
    }
  };
}

export const getMostViewedByCategory = createCategorySectionFetcher('isMostRead', 5);
export const getPopularByCategory = createCategorySectionFetcher('isPopularNews', 5);
export const getTopSliderByCategory = createCategorySectionFetcher('isTopSlider', 10);
export const getHeadlineByCategory = createCategorySectionFetcher('isHeadline', 10);
export const getTopNewsByCategory = createCategorySectionFetcher('isTopNews', 5);

export async function getArticlesByCategorySlug(categorySlug, limit = 20, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[category][slug][$eq]': categorySlug,
    'populate[0]': 'cover',
    'populate[1]': 'category',
    'populate[2]': 'author',
    'pagination[limit]': limit,
    // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
    'pagination[withCount]': 'false',
    'sort': 'publishedAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}

export async function getArticlesByCategory(categorySlug, limit = 10, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[category][slug][$eq]': categorySlug,
    'populate[0]': 'cover',
    'populate[1]': 'author',
    'populate[2]': 'category',
    'pagination[limit]': limit,
    // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
    'pagination[withCount]': 'false',
    'sort': 'createdAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}

export async function getArticlesByCategoryEnhanced(categorySlug, limit = 10, options = {}, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[category][slug][$eq]': categorySlug,
    // Only what the category page list renders. populate=* used to send each
    // article's full content, tags, SEO and author (~175 KB for 19 articles).
    'fields[0]': 'title',
    'fields[1]': 'slug',
    'fields[2]': 'excerpt',
    'fields[3]': 'publishedAt',
    'fields[4]': 'createdAt',
    'populate[cover][fields][0]': 'url',
    'populate[cover][fields][1]': 'alternativeText',
    'populate[category][fields][0]': 'name',
    'populate[category][fields][1]': 'slug',
    'pagination[pageSize]': limit,
    'pagination[page]': options.page || 1,
    'sort': options.sort || 'createdAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}


export async function incrementViewCount(articleId, currentViews) {
  try {
    return await fetchAPI(`/articles/${articleId}`, {
      method: 'PUT',
      body: JSON.stringify({
        data: {
          viewCount: (currentViews || 0) + 1,
        },
      }),
    });
  } catch (error) {
    console.warn('Error incrementing view count:', error);
    return null;
  }
}

export async function searchArticles(query, limit = 20, page = 1, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[$or][0][title][$contains]': query,
    'filters[$or][1][content][$contains]': query,
    'populate[0]': 'cover',
    'populate[1]': 'category',
    'populate[2]': 'author',
    'pagination[page]': page,
    'pagination[pageSize]': limit,
    'sort': 'publishedAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}

// Tag-filtered section fetchers for sidebar
function createTagSectionFetcher(flagName, defaultLimit = 10) {
  return async function(tagSlug, limit = defaultLimit, locale = 'bn') {
    try {
      const params = {
        [`filters[${flagName}][$eq]`]: 'true',
        'filters[tags][slug][$eq]': tagSlug,
        'populate[0]': 'cover',
        'populate[1]': 'author',
        'populate[2]': 'category',
        'pagination[limit]': limit,
        // Fixed-size lists never read meta.pagination.total; skip Strapi's extra COUNT query.
        'pagination[withCount]': 'false',
        'sort': 'createdAt:desc',
      };
      return await fetchSectionList(params, limit, locale);
    } catch (error) {
      return { data: [] };
    }
  };
}

export const getMostViewedByTag = createTagSectionFetcher('isMostRead', 5);
export const getPopularByTag = createTagSectionFetcher('isPopularNews', 5);
export const getTopSliderByTag = createTagSectionFetcher('isTopSlider', 10);
export const getHeadlineByTag = createTagSectionFetcher('isHeadline', 10);

export async function getArticlesByTagEnhanced(tagSlug, limit = 10, options = {}, locale = 'bn') {
  const strapiLocale = getStrapiLocale(locale);
  const queryParams = new URLSearchParams({
    'filters[tags][slug][$eq]': tagSlug,
    'populate': '*',
    'pagination[pageSize]': limit,
    'pagination[page]': options.page || 1,
    'sort': options.sort || 'createdAt:desc',
    'locale': strapiLocale,
  });

  return await fetchAPI(`/articles?${queryParams}`);
}
