"use client"

import Layout from '@/components/ltr/layout/layout';
import useRemoveBodyClass from '@/components/ltr/useEffect-hook/useEffect-hook';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import StickyBox from 'react-sticky-box';
import 'animate.css/animate.css';
import { getCategoryBySlug } from '@/services/categoryService';
import { getArticlesByCategoryEnhanced, getMostViewedByCategory, getPopularByCategory } from '@/services/articleService';
import { getGlobalSettings } from '@/services/globalService';
import { getStrapiMedia, formatDate } from '@/lib/strapi';
import ImageWithFallback from '@/components/ui/ImageWithFallback';
import Pagination from '@/components/ui/Pagination';
import { useLanguage } from '@/lib/LanguageContext';

const dictionary = {
    en: {
        loading: "Loading...",
        loadingTitle: "Loading: News title will appear here...",
        home: "Home",
        mostViewed: "Most Viewed",
        popularNews: "Popular News",
        join: "Join",
        followers: "Followers",
        subscribers: "Subscribers",
        fans: "Fans",
        noNews: "No news found in this category.",
        by: "by",
        latestArticles: "Latest Articles"
    },
    bn: {
        loading: "লোড হচ্ছে...",
        loadingTitle: "লোড হচ্ছে: সংবাদের শিরোনাম এখানে দেখাবে...",
        home: "হোম",
        mostViewed: "সর্বাধিক দেখা",
        popularNews: "জনপ্রিয় সংবাদ",
        join: "যোগ দিন",
        followers: "অনুসরণকারীরা",
        subscribers: "সাবস্ক্রাইবার",
        fans: "ফ্যান",
        noNews: "এই বিভাগে কোনো সংবাদ পাওয়া যায়নি।",
        by: "লিখেছেন:",
        latestArticles: "সাম্প্রতিক নিবন্ধ"
    }
};

// ---- Helper ----
function getAttr(article) {
    return article?.attributes || article || {};
}

function getInitialState(initialData, fallbackSlug = '', fallbackPage = 1) {
    return {
        loading: !initialData,
        isNotFound: initialData?.isNotFound || false,
        categoryName: initialData?.categoryName || '',
        featuredImage: initialData?.featuredImage || null,
        articles: initialData?.articles || [],
        pagination: initialData?.pagination || null,
        mostViewed: initialData?.mostViewed || [],
        popularNews: initialData?.popularNews || [],
        globalSettings: initialData?.globalSettings || null,
        slug: initialData?.slug || fallbackSlug,
        page: initialData?.page || fallbackPage,
    };
}

const CategoryPage = ({ initialData = null, slug = '', page = 1 }) => {
    useRemoveBodyClass(['None'], ['home-seven', 'home-nine', 'boxed-layout', 'home-six', 'home-two']);
    const { locale } = useLanguage();
    const t = dictionary[locale] || dictionary.bn;

    const initialState = useMemo(() => getInitialState(initialData, slug, page), [initialData, slug, page]);
    const [loading, setLoading] = useState(initialState.loading);
    const [isNotFound, setIsNotFound] = useState(initialState.isNotFound);
    const [categoryName, setCategoryName] = useState(initialState.categoryName);
    const [featuredImage, setFeaturedImage] = useState(initialState.featuredImage);
    const [articles, setArticles] = useState(initialState.articles);
    const [pagination, setPagination] = useState(initialState.pagination);
    const [mostViewed, setMostViewed] = useState(initialState.mostViewed);
    const [popularNews, setPopularNews] = useState(initialState.popularNews);
    const [globalSettings, setGlobalSettings] = useState(initialState.globalSettings);

    const requestSlug = slug || initialState.slug || '';
    const requestPage = Number(page) > 0 ? Number(page) : Number(initialState.page) || 1;
    const serverSeedKey = `${initialData?.slug || ''}:${initialData?.page || 1}:${initialData?.locale || 'bn'}`;
    const requestKey = `${requestSlug}:${requestPage}:${locale}`;
    const skipFetchKeyRef = useRef(serverSeedKey);

    useEffect(() => {
        setLoading(initialState.loading);
        setIsNotFound(initialState.isNotFound);
        setCategoryName(initialState.categoryName);
        setFeaturedImage(initialState.featuredImage);
        setArticles(initialState.articles);
        setPagination(initialState.pagination);
        setMostViewed(initialState.mostViewed);
        setPopularNews(initialState.popularNews);
        setGlobalSettings(initialState.globalSettings);
        skipFetchKeyRef.current = serverSeedKey;
    }, [initialState, serverSeedKey]);

    useEffect(() => {
        if (!requestSlug) return;

        if (skipFetchKeyRef.current && skipFetchKeyRef.current === requestKey) {
            skipFetchKeyRef.current = '';
            setLoading(false);
            return;
        }

        const fetchData = async () => {
            setLoading(true);
            try {
                const [catData, articlesRes, globalRes] = await Promise.all([
                    getCategoryBySlug(requestSlug, locale).catch(() => null),
                    getArticlesByCategoryEnhanced(requestSlug, 19, { page: requestPage }, locale).catch(() => ({ data: [] })),
                    getGlobalSettings(locale).catch(() => ({ data: null })),
                ]);

                if (!catData) {
                    setIsNotFound(true);
                    return;
                }

                const name = catData?.attributes?.name || catData?.name || slug;
                setCategoryName(name);
                setFeaturedImage(catData?.attributes?.featuredImage || catData?.featuredImage || null);
                setArticles(articlesRes?.data || []);
                setPagination(articlesRes?.meta?.pagination || null);
                const globalRaw = globalRes?.data || globalRes || null;
                setGlobalSettings(globalRaw?.attributes || globalRaw);
                setLoading(false);

                // Fetch secondary sidebar blocks after primary page content is visible.
                const [mostViewedRes, popularRes] = await Promise.all([
                    getMostViewedByCategory(requestSlug, 5, locale).catch(() => ({ data: [] })),
                    getPopularByCategory(requestSlug, 5, locale).catch(() => ({ data: [] })),
                ]);
                setMostViewed(mostViewedRes?.data || []);
                setPopularNews(popularRes?.data || []);
            } catch (e) {
                console.error('CategoryPage fetch error:', e);
                setIsNotFound(true);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [requestSlug, requestPage, requestKey, locale]);

    if (isNotFound) {
        return notFound();
    }

    const hasMainArticles = articles.length > 0;
    const showMainLoading = loading && !hasMainArticles;
    const showNoNews = !loading && !hasMainArticles;

    return (
        <Layout hideMiddleHeader={true} globalSettings={globalSettings}>
            {/* START PAGE TITLE */}
            <div className="page-title article-page-title">
                <div className="container">
                    <div className="align-items-center row">
                        <div className="col">
                            <h1 className="mb-sm-0">
                                <strong>{categoryName}</strong>
                            </h1>
                        </div>
                        <div className="col-12 col-sm-auto">
                            <nav aria-label="breadcrumb">
                                <ol className="breadcrumb d-inline-block">
                                    <li className="breadcrumb-item">
                                        <Link href="/">{t.home}</Link>
                                    </li>
                                    <li className="breadcrumb-item active" aria-current="page">
                                        {categoryName}
                                    </li>
                                </ol>
                            </nav>
                        </div>
                    </div>
                </div>
            </div>
            {/* END OF /. PAGE TITLE */}

            {/* *** START PAGE MAIN CONTENT *** */}
            <main className="page_main_wrapper article-page-wrapper">
                <div className="container">
                    <div className="row row-m article-layout-row">
                        {/* START MAIN CONTENT */}
                        <div className="col-p main-content article-main-content">
                            {showMainLoading ? (
                                <div className="category-empty-note text-center">
                                    <p>{t.loading}</p>
                                </div>
                            ) : hasMainArticles ? (
                                <div className="post-inner categoty-style-1 category-latest-articles">
                                    <div className="post-head">
                                        <h2 className="title">
                                            <strong>{t.latestArticles.split(' ')[0]}</strong> {t.latestArticles.split(' ').slice(1).join(' ')}
                                        </h2>
                                    </div>
                                    <div className="post-body">
                                        {articles.map((article) => {
                                            const a = getAttr(article);
                                            const slug = a.slug || article?.id || '#';
                                            const coverUrl = getStrapiMedia(a.cover, '/default.jpg');
                                            const catName = categoryName || a.category?.data?.attributes?.name || a.category?.name || '';
                                            const date = formatDate(a.publishedAt || a.createdAt, locale);
                                            return (
                                                <div className="news-list-item articles-list" key={article.id}>
                                                    <div className="img-wrapper">
                                                        <Link href={`/article/${slug}`} className="thumb">
                                                            <ImageWithFallback src={coverUrl} width={218} height={150} alt={a.title} className="img-fluid w-100" />
                                                        </Link>
                                                    </div>
                                                    <div className="post-info-2">
                                                        <h4><Link href={`/article/${slug}`} className="title">{a.title}</Link></h4>
                                                        <ul className="align-items-center authar-info d-flex flex-wrap gap-1">
                                                            <li><span className="post-category mb-0">{catName}</span></li>
                                                            {date && <li><i className="ti ti-timer" /> {date}</li>}
                                                        </ul>
                                                        {a.excerpt && <p className="d-lg-block d-none">{a.excerpt}</p>}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                    {/* Pagination */}
                                    {pagination && (
                                        <div className="post-footer">
                                            <div className="row thm-margin">
                                                <div className="col-xs-12 col-sm-12 col-md-12 thm-padding">
                                                    <Pagination
                                                        currentPage={pagination.page}
                                                        totalPages={pagination.pageCount}
                                                        basePath={`/${requestSlug}`}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : showNoNews ? (
                                <div className="category-empty-note text-center">
                                    <p>{t.noNews}</p>
                                </div>
                            ) : null}
                        </div>
                        {/* END OF /. MAIN CONTENT */}

                        {/* START SIDE CONTENT */}
                        <div className={`col-p rightSidebar article-sidebar-col ${locale === 'bn' ? 'rightSidebar-locale-bn' : ''}`}>
                            <StickyBox offsetTop={100} offsetBottom={20} className="article-sidebar-sticky">
                                {/* SOCIAL COUNTER */}
                                <div className="article-social-card mb-2">
                                    <div className="align-items-center d-flex fs-6 justify-content-center mb-1 text-center social-counter-total">
                                        <i className="fa-solid fa-heart text-primary me-1" /> {t.join}{" "}
                                        <span className="fw-bold mx-1">
                                            {globalSettings?.socialTotalFollowers || '0'}
                                        </span> {t.followers}
                                    </div>
                                    {/* SOCIAL ICONS */}
                                    <div className="social-media-inner mb-0">
                                        <ul className="g-1 row social-media">
                                        <li className="col-4">
                                            <a href={globalSettings?.socialRssUrl || '#'} className="rss" target="_blank" rel="noopener noreferrer">
                                                <i className="fas fa-rss" />
                                                <div>{globalSettings?.socialRssSubscribers || '0'}</div>
                                                <p>{t.subscribers}</p>
                                            </a>
                                        </li>
                                        <li className="col-4">
                                            <a href={globalSettings?.socialFacebookUrl || '#'} className="fb" target="_blank" rel="noopener noreferrer">
                                                <i className="fab fa-facebook-f" />
                                                <div>{globalSettings?.socialFacebookFans || '0'}</div>
                                                <p>{t.fans}</p>
                                            </a>
                                        </li>
                                        <li className="col-4">
                                            <a href={globalSettings?.socialInstagramUrl || '#'} className="insta" target="_blank" rel="noopener noreferrer">
                                                <i className="fab fa-instagram" />
                                                <div>{globalSettings?.socialInstagramFollowers || '0'}</div>
                                                <p>{t.followers}</p>
                                            </a>
                                        </li>
                                        <li className="col-4">
                                            <a href={globalSettings?.socialYoutubeUrl || '#'} className="you_tube" target="_blank" rel="noopener noreferrer">
                                                <i className="fab fa-youtube" />
                                                <div>{globalSettings?.socialYoutubeSubscribers || '0'}</div>
                                                <p>{t.subscribers}</p>
                                            </a>
                                        </li>
                                        <li className="col-4">
                                            <a href={globalSettings?.socialTwitterUrl || '#'} className="twitter" target="_blank" rel="noopener noreferrer">
                                                <i className="fab fa-twitter" />
                                                <div>{globalSettings?.socialTwitterFollowers || '0'}</div>
                                                <p>{t.followers}</p>
                                            </a>
                                        </li>
                                        <li className="col-4">
                                            <a href={globalSettings?.socialPinterestUrl || '#'} className="pint" target="_blank" rel="noopener noreferrer">
                                                <i className="fab fa-pinterest-p" />
                                                <div>{globalSettings?.socialPinterestFollowers || '0'}</div>
                                                <p>{t.followers}</p>
                                            </a>
                                        </li>
                                        </ul>
                                    </div>
                                </div>
                                {/* ADVERTISEMENT */}
                                {(featuredImage?.url || featuredImage?.data?.attributes?.url) && (
                                    <div className="add-inner">
                                        <ImageWithFallback
                                            src={getStrapiMedia(featuredImage)}
                                            className="img-fluid"
                                            alt={categoryName}
                                            width={300}
                                            height={250}
                                            style={{ width: '100%', height: 'auto' }}
                                        />
                                    </div>
                                )}
                                {/* NAV TABS */}
                                <div className={`tabs-wrapper ${locale === 'bn' ? 'tabs-wrapper-bn' : 'tabs-wrapper-en'}`}>
                                    <ul className="nav nav-tabs" id="myTab" role="tablist">
                                        <li className="nav-item" role="presentation">
                                            <button
                                                className="nav-link border-0 active"
                                                id="most-viewed"
                                                data-bs-toggle="tab"
                                                data-bs-target="#most-viewed-pane"
                                                type="button"
                                                role="tab"
                                                aria-controls="most-viewed-pane"
                                                aria-selected="true"
                                            >
                                                {t.mostViewed}
                                            </button>
                                        </li>
                                        <li className="nav-item" role="presentation">
                                            <button
                                                className="nav-link border-0"
                                                id="popular-news"
                                                data-bs-toggle="tab"
                                                data-bs-target="#popular-news-pane"
                                                type="button"
                                                role="tab"
                                                aria-controls="popular-news-pane"
                                                aria-selected="false"
                                            >
                                                {t.popularNews}
                                            </button>
                                        </li>
                                    </ul>
                                    <div className="tab-content" id="myTabContent">
                                        {/* Most Viewed Tab */}
                                        <div
                                            className="tab-pane fade show active"
                                            id="most-viewed-pane"
                                            role="tabpanel"
                                            aria-labelledby="most-viewed"
                                            tabIndex={0}
                                        >
                                            <div className="most-viewed">
                                                <ul id="most-today" className="content tabs-content">
                                                    {mostViewed.map((article, i) => {
                                                        const a = getAttr(article);
                                                        const s = a.slug || article?.id || '#';
                                                        return (
                                                            <li key={article.id}>
                                                                <span className="count">{String(i + 1).padStart(2, '0')}</span>
                                                                <span className="text">
                                                                    <Link href={`/article/${s}`}>{a.title}</Link>
                                                                </span>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            </div>
                                        </div>
                                        {/* Popular News Tab */}
                                        <div
                                            className="tab-pane fade"
                                            id="popular-news-pane"
                                            role="tabpanel"
                                            aria-labelledby="popular-news"
                                            tabIndex={0}
                                        >
                                            <div className="popular-news">
                                                {popularNews.map((article) => {
                                                    const a = getAttr(article);
                                                    const s = a.slug || article?.id || '#';
                                                    const date = formatDate(a.publishedAt || a.createdAt);
                                                    return (
                                                        <div className="p-post" key={article.id}>
                                                            <h4><Link href={`/article/${s}`}>{a.title}</Link></h4>
                                                            <ul className="authar-info d-flex flex-wrap justify-content-center">
                                                                {date && (
                                                                    <li className="date">
                                                                        <a href="#"><i className="ti ti-timer" /> {date}</a>
                                                                    </li>
                                                                )}
                                                            </ul>
                                                            {a.rating > 0 && (
                                                            <div className="reatting-2">
                                                                {[1,2,3,4,5].map(star => (
                                                                    <i key={star} className={`fas ${a.rating >= star ? 'fa-star' : a.rating >= star - 0.5 ? 'fa-star-half-alt' : 'far fa-star'}`} />
                                                                ))}
                                                            </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {/* END OF /. NAV TABS */}
                            </StickyBox>
                        </div>
                        {/* END OF /. SIDE CONTENT */}
                    </div>
                </div>
            </main>
            {/* *** END OF /. PAGE MAIN CONTENT *** */}
        </Layout>
    );
};

export default CategoryPage;
