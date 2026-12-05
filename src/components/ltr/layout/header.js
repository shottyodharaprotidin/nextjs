"use client";
import Link from '@/components/locale-link';
import { usePathname, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import React, { useEffect, useState, useRef } from 'react';
import { formatDate, getStrapiMedia, toBengaliNumber } from '@/lib/strapi';
import { getCurrentWeather } from '@/services/weatherService';
import { resolveClientLocation } from '@/services/locationService';
import { getMenuItems, getAdsManagement, getHeaderTop } from '@/services/globalService';
import { getCategoriesWithChildren } from '@/services/categoryService';
import { useLanguage } from '@/lib/LanguageContext';
import { localizePath, stripLocale } from '@/lib/locale-path';
import { useHeaderData } from '@/lib/HeaderDataContext';
import ThemeChanger from '../style-selectors/style-selector';

const WiDaySunny = dynamic(() => import('weather-icons-react').then((mod) => mod.WiDaySunny), { ssr: false });
const WiDayCloudy = dynamic(() => import('weather-icons-react').then((mod) => mod.WiDayCloudy), { ssr: false });
const WiCloud = dynamic(() => import('weather-icons-react').then((mod) => mod.WiCloud), { ssr: false });
const WiRain = dynamic(() => import('weather-icons-react').then((mod) => mod.WiRain), { ssr: false });
const WiSnow = dynamic(() => import('weather-icons-react').then((mod) => mod.WiSnow), { ssr: false });
const WiThunderstorm = dynamic(() => import('weather-icons-react').then((mod) => mod.WiThunderstorm), { ssr: false });
const WiFog = dynamic(() => import('weather-icons-react').then((mod) => mod.WiFog), { ssr: false });

const MENU_COMPONENT_SUFFIXES = new Set([
    'base-link',
    'menu-button',
    'dropdown-menu',
    'dropdown-header',
    'nested-dropdown',
    'mega-menu',
    'video-menu',
]);

const normalizeMenuComponent = (component) => {
    if (typeof component !== 'string') {
        return '';
    }

    const trimmedComponent = component.trim();
    const suffix = trimmedComponent.split('.').pop();

    if (suffix && MENU_COMPONENT_SUFFIXES.has(suffix)) {
        return `navigation.${suffix}`;
    }

    return trimmedComponent;
};

const normalizeMenuPath = (value) => {
    if (typeof value !== 'string') {
        return value;
    }

    const trimmedValue = value.trim();
    if (!trimmedValue || trimmedValue === '#') {
        return '#';
    }

    if (/^https?:\/\//i.test(trimmedValue)) {
        return trimmedValue;
    }

    return trimmedValue.replace(/\s+/g, '');
};

const getMenuOpenInNewTab = (item) => Boolean(
    item?.openInNewTab ?? item?.oopenInNewTab ?? item?.openInNeewTab
);

const normalizeMenuItem = (item) => {
    if (!item || typeof item !== 'object') {
        return item;
    }

    const data = item.attributes || item;
    const normalizedItem = {
        ...data,
        __component: normalizeMenuComponent(item.__component || data.__component),
        url: normalizeMenuPath(data.url),
        slug: normalizeMenuPath(data.slug),
        openInNewTab: getMenuOpenInNewTab(data),
    };

    if (Array.isArray(data.subMenus)) {
        normalizedItem.subMenus = data.subMenus.map(normalizeMenuItem).filter(Boolean);
    }

    if (Array.isArray(data.sections)) {
        normalizedItem.sections = data.sections.map((section) => ({
            ...section,
            links: Array.isArray(section?.links)
                ? section.links.map(normalizeMenuItem).filter(Boolean)
                : [],
        }));
    }

    if (Array.isArray(data.videos)) {
        normalizedItem.videos = data.videos.map((video) => ({
            ...video,
            url: normalizeMenuPath(video?.url),
            slug: normalizeMenuPath(video?.slug),
            openInNewTab: getMenuOpenInNewTab(video),
        }));
    }

    return normalizedItem;
};

const normalizeMenuCollection = (items) => Array.isArray(items)
    ? items.map(normalizeMenuItem).filter(Boolean)
    : [];

// Helper function to get weather icon
const getWeatherIcon = (iconName) => {
    switch (iconName) {
        case 'sunny': return <WiDaySunny size={28} />;
        case 'partly-cloudy': return <WiDayCloudy size={28} />;
        case 'cloudy': return <WiCloud size={28} />;
        case 'rainy': return <WiRain size={28} />;
        case 'snowy': return <WiSnow size={28} />;
        case 'thunderstorm': return <WiThunderstorm size={28} />;
        case 'foggy': return <WiFog size={28} />;
        default: return <WiDaySunny size={28} />;
    }
};

const Header = ({ hideMiddleHeader = false, globalSettings, initialHeaderData = null }) => {
    const contextHeaderData = useHeaderData();
    const seedHeaderData = initialHeaderData || contextHeaderData;
    const hasServerHeaderSeed = Boolean(
        seedHeaderData?.headerMenuItems?.length ||
        seedHeaderData?.mobileMenuItems?.length ||
        seedHeaderData?.sidebarMenuItems?.length ||
        seedHeaderData?.categoryTree?.length ||
        seedHeaderData?.headerTopData
    );

    const { locale } = useLanguage();
    const [weather, setWeather] = useState(seedHeaderData?.headerWeather || { temp: null, weatherCode: null, icon: 'cloudy' });
    const [isSidebarActive, setSidebarActive] = useState(false);
    const [isOverlayActive, setOverlayActive] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [openMobileQuickDropdownKey, setOpenMobileQuickDropdownKey] = useState(null);
    const [openMobileQuickSubmenuKey, setOpenMobileQuickSubmenuKey] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const router = useRouter();
    // Address without /en, to compare with menu links (which are Bangla addresses)
    const path = stripLocale(usePathname() || '/');
   
    const toggleSidebar = () => {
        setSidebarActive(!isSidebarActive);
        setOverlayActive(!isOverlayActive);
    };

    const closeSidebar = () => {
        setSidebarActive(false);
        setOverlayActive(false);
    };

    const [currentDate, setCurrentDate] = useState(seedHeaderData?.headerCurrentDate || '');
    const [menuItems, setMenuItems] = useState(seedHeaderData?.headerMenuItems || []);
    const [sidebarMenuItems, setSidebarMenuItems] = useState(seedHeaderData?.sidebarMenuItems || []);
    const [mobileMenuItems, setMobileMenuItems] = useState(seedHeaderData?.mobileMenuItems || []);
    const [expandedSidebarItems, setExpandedSidebarItems] = useState({});
    const [sidebarData, setSidebarData] = useState(seedHeaderData?.sidebarData || null);
    const [categoryTree, setCategoryTree] = useState(seedHeaderData?.categoryTree || []);

    const [headerTopData, setHeaderTopData] = useState(seedHeaderData?.headerTopData || null);
    const [adsData, setAdsData] = useState(null);
    const [headerLogo, setHeaderLogo] = useState(seedHeaderData?.headerLogo || null);
    const navbarNavRef = useRef(null);

    const hasWeatherTemp = weather.temp !== null && weather.temp !== undefined && !Number.isNaN(Number(weather.temp));
    const roundedHeaderTemp = hasWeatherTemp ? Math.round(Number(weather.temp)) : null;
    const weatherTempText = hasWeatherTemp
        ? (locale === 'bn' ? toBengaliNumber(roundedHeaderTemp) : roundedHeaderTemp)
        : '--';
    const weatherUnitText = locale === 'bn' ? '°সে' : '°C';

    useEffect(() => {
        // Restore menu from localStorage immediately (before API)
        if (!hasServerHeaderSeed && typeof window !== 'undefined') {
            try {
                const cachedHeaderMenu = window.localStorage.getItem(`headerMenu:${locale}`) || window.localStorage.getItem('headerMenu:last');
                const cachedMobileMenu = window.localStorage.getItem(`mobileMenu:${locale}`) || window.localStorage.getItem('mobileMenu:last');
                if (cachedHeaderMenu) {
                    const p = JSON.parse(cachedHeaderMenu);
                    if (Array.isArray(p) && p.length > 0) setMenuItems(p);
                }
                if (cachedMobileMenu) {
                    const p = JSON.parse(cachedMobileMenu);
                    if (Array.isArray(p) && p.length > 0) setMobileMenuItems(p);
                }
            } catch {}
        }

        // Fire all header API calls in parallel
        const fetchAll = async () => {
            const tasks = [
                getAdsManagement(),
                seedHeaderData?.headerTopData ? Promise.resolve(null) : getHeaderTop(locale),
                hasServerHeaderSeed ? Promise.resolve(null) : getMenuItems('header', locale),
                hasServerHeaderSeed ? Promise.resolve(null) : getMenuItems('sidebar', locale),
                hasServerHeaderSeed ? Promise.resolve(null) : getCategoriesWithChildren(locale),
            ];

            const [adsRes, headerTopRes, headerMenuRes, sidebarMenuRes, categoryTreeRes] =
                await Promise.allSettled(tasks);

            if (adsRes.status === 'fulfilled' && adsRes.value) {
                setAdsData(adsRes.value?.data || adsRes.value || null);
            }
            if (headerTopRes.status === 'fulfilled' && headerTopRes.value) {
                setHeaderTopData(headerTopRes.value?.data || headerTopRes.value || null);
            }
            if (headerMenuRes.status === 'fulfilled' && headerMenuRes.value) {
                const res = headerMenuRes.value;
                const headerMenuData = res?.data || [];
                setMenuItems(headerMenuData);
                const attrs = res?.attributes || {};
                if (attrs.logo) setHeaderLogo(getStrapiMedia(attrs.logo));
                const mobileMenuData = attrs.mobileMenu || [];
                setMobileMenuItems(mobileMenuData);
                if (typeof window !== 'undefined') {
                    try {
                        window.localStorage.setItem(`headerMenu:${locale}`, JSON.stringify(headerMenuData));
                        window.localStorage.setItem('headerMenu:last', JSON.stringify(headerMenuData));
                        window.localStorage.setItem(`mobileMenu:${locale}`, JSON.stringify(mobileMenuData));
                        window.localStorage.setItem('mobileMenu:last', JSON.stringify(mobileMenuData));
                    } catch {}
                }
            }
            if (sidebarMenuRes.status === 'fulfilled' && sidebarMenuRes.value) {
                if (setSidebarMenuItems) {
                    setSidebarMenuItems(sidebarMenuRes.value?.data || []);
                    setSidebarData(sidebarMenuRes.value?.attributes || null);
                }
            }
            if (categoryTreeRes.status === 'fulfilled' && categoryTreeRes.value) {
                setCategoryTree(categoryTreeRes.value || []);
            }
        };

        fetchAll();

        // Weather can load independently (needs geolocation, slower)
        const fetchHeaderWeather = async () => {
            const coords = await resolveClientLocation(locale);
            const data = await getCurrentWeather(coords?.lat, coords?.lon, locale, { noCache: true });
            setWeather(data);
        };
        fetchHeaderWeather();
    }, [locale, hasServerHeaderSeed]);

    const toggleSidebarSubMenu = (itemId) => {
        setExpandedSidebarItems(prev => ({ ...prev, [itemId]: !prev[itemId] }));
    };

    useEffect(() => {
        // Set current date on mount to avoid hydration mismatch, including Bangla Date
        if (!currentDate) {
            setCurrentDate(formatDate(new Date().toISOString(), locale, true));
        }

        // Update document title and html lang when locale changes
        if (typeof document !== 'undefined') {
            document.documentElement.lang = locale === 'bn' ? 'bn' : 'en';
            
            // Fetch global settings for the current locale to get the right site name
            import('@/services/globalService').then(({ getGlobalSettings }) => {
                getGlobalSettings(locale).then(res => {
                    const attrs = res?.data?.attributes || res?.data || {};
                    const seo = attrs.defaultSeo || {};
                    const title = attrs.siteName || seo.metaTitle || 
                        (locale === 'bn' ? 'সত্যধারা প্রতিদিন' : 'Shottyodhara Protidin');
                    document.title = title;
                }).catch(() => {
                    document.title = locale === 'bn' ? 'সত্যধারা প্রতিদিন' : 'Shottyodhara Protidin';
                });
            });
        }
    }, [locale]);

    useEffect(() => {
        const dismissOverlay = document.querySelector('#dismiss');
        const overlay = document.querySelector('.overlay');
        const navIcon = document.querySelector('#nav-icon');

        if (dismissOverlay && overlay) {
            dismissOverlay.addEventListener('click', closeSidebar);
            overlay.addEventListener('click', closeSidebar);
        }

        if (navIcon) {
            navIcon.addEventListener('click', toggleSidebar);
        }

        return () => {
            if (dismissOverlay && overlay) {
                dismissOverlay.removeEventListener('click', closeSidebar);
                overlay.removeEventListener('click', closeSidebar);
            }
            if (navIcon) {
                navIcon.removeEventListener('click', toggleSidebar);
            }
        };
    }, [isSidebarActive, isOverlayActive]);

    // Auto-shrink navbar font to fit in one row
    useEffect(() => {
        const navEl = navbarNavRef.current;
        if (!navEl) return;

        const fitNav = () => {
            // Only apply on desktop (lg+)
            if (window.innerWidth < 992) {
                navEl.style.fontSize = '';
                return;
            }
            
            // UNIFIED LOGIC FOR ALL PAGES
            const container = navEl.closest('.container');
            if (!container) return;
            
            let siblingsWidth = 0;
            
            // Calculate width of right icons (search & theme)
            const rightIconsContainer = container.querySelector('.d-none.d-lg-flex');
            if (rightIconsContainer) {
                siblingsWidth += rightIconsContainer.offsetWidth;
            }
            
            const collapse = navEl.closest('.navbar-collapse');
            if (collapse && collapse.parentElement) {
                // Also subtract width of other siblings in the navbar container
                Array.from(collapse.parentElement.children).forEach(child => {
                    if (child !== collapse && child !== rightIconsContainer && window.getComputedStyle(child).display !== 'none') {
                        siblingsWidth += child.offsetWidth;
                    }
                });
            }
            
            const maxWidth = container.clientWidth - siblingsWidth - 20;
            
            const baseFontSize = locale === 'bn' ? 20 : 16;
            // Use consistent minFontSize parameters
            const minFontSize = locale === 'bn' ? 14 : 11;
            
            navEl.style.fontSize = baseFontSize + 'px';
            let fontSize = baseFontSize;

            // With flex:1 1 0% on .navbar-collapse, the nav ul fills the collapse
            // exactly, so scrollWidth == clientWidth always. Temporarily force
            // min-width: max-content to get the true intrinsic content width.
            const getIntrinsicWidth = () => {
                const saved = navEl.style.minWidth;
                navEl.style.minWidth = 'max-content';
                const w = navEl.scrollWidth;
                navEl.style.minWidth = saved;
                return w;
            };

            while (getIntrinsicWidth() > maxWidth && fontSize > minFontSize) {
                fontSize -= 0.5;
                navEl.style.fontSize = fontSize + 'px';
            }
        };

        // Use ResizeObserver to detect zoom/resize changes reliably
        const containerRef = navEl.closest('.container');
        let ro;
        if (containerRef && typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => fitNav());
            ro.observe(containerRef);
        }

        // Run at 200ms for initial sizing, and again at 1000ms to catch
        // ThemeChanger which loads asynchronously and affects icon width measurement.
        const timer = setTimeout(fitNav, 200);
        const timer2 = setTimeout(fitNav, 1000);
        
        return () => {
            clearTimeout(timer);
            clearTimeout(timer2);
            if (ro) ro.disconnect();
        };
    }, [menuItems]);

    useEffect(() => {
        const fullSkinSearch = () => {
            let wHeight = window.innerHeight;
            const fullscreenSearchform = document.getElementById('fullscreen-searchform');
            if(fullscreenSearchform) fullscreenSearchform.style.top = `${wHeight / 2}px`;

            window.addEventListener('resize', () => {
                wHeight = window.innerHeight;
                if(fullscreenSearchform) fullscreenSearchform.style.top = `${wHeight / 2}px`;
            });
        };

        fullSkinSearch();
    }, []);

    const handleSearchButtonClick = () => {
        setIsSearchOpen(!isSearchOpen);
    };

    const handleCloseButtonClick = () => {
        setIsSearchOpen(false);
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            router.push(localizePath(`/search?q=${encodeURIComponent(searchQuery.trim())}`, locale));
            setIsSearchOpen(false);
            setSearchQuery('');
        }
    };

    const renderMenuItem = (item, index, visibilityClass = "") => {
        const data = normalizeMenuItem(item);
        const component = data?.__component;
        const isBanglaLocale = locale === 'bn';
        const megaHeadingStyle = isBanglaLocale ? { fontSize: '26px', fontWeight: 300, lineHeight: 1.3 } : undefined;
        const megaItemStyle = isBanglaLocale ? { fontSize: '22px', fontWeight: 300, lineHeight: 1.3 } : undefined;
        
        // Handle Component: Navigation.base-link
        if (component === 'navigation.base-link') {
            const slug = data.url || data.slug || '#';
            const url = slug.startsWith('http') || slug === '#' ? slug : (slug.startsWith('/') ? slug : `/${slug}`);
            return (
                <li className={`nav-item ${visibilityClass}`} key={index}>
                    <Link className="nav-link" href={url} target={data.openInNewTab ? "_blank" : "_self"}>
                        {data.title}
                    </Link>
                </li>
            );
        }

        // Handle Component: Navigation.menu-button
        if (component === 'navigation.menu-button') {
            const slug = data.url || '#';
            const url = slug.startsWith('http') || slug === '#' ? slug : (slug.startsWith('/') ? slug : `/${slug}`);
            const btnClass = data.buttonType === 'primary' ? 'btn-primary' : (data.buttonType === 'secondary' ? 'btn-secondary' : 'btn-outline-primary');
            return (
                <li className={`nav-item d-flex align-items-center ms-lg-2 ${visibilityClass}`} key={index}>
                    <Link className={`btn ${btnClass} btn-sm text-white`} href={url}>
                        {data.title}
                    </Link>
                </li>
            );
        }

        // Handle Component: Navigation.dropdown-menu
        if (component === 'navigation.dropdown-menu') {
            const subMenus = data.subMenus || [];
            return (
                <li className={`nav-item dropdown ${visibilityClass}`} key={index}>
                    <Link className="nav-link dropdown-toggle" href="#" id={`dropdown-${index}`} data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false">
                        {data.title}
                    </Link>
                    <ul className="dropdown-menu" aria-labelledby={`dropdown-${index}`}>
                        {subMenus.map((sub, i) => {
                            const normalizedSub = normalizeMenuItem(sub);
                            const subComponent = normalizedSub?.__component;
                            if (subComponent === 'navigation.dropdown-header') {
                                return (
                                    <li key={i}>
                                        <h6 className="dropdown-header fw-bold text-dark">{normalizedSub.title}</h6>
                                    </li>
                                );
                            }
                            if (subComponent === 'navigation.nested-dropdown') {
                                const nestedItems = normalizedSub.subMenus || [];
                                return (
                                    <li className="nav-item dropdown dropend" key={i}>
                                        <Link className="dropdown-item dropdown-toggle" href="#" data-bs-toggle="dropdown" aria-expanded="false">
                                            {normalizedSub.title}
                                        </Link>
                                        <ul className="dropdown-menu">
                                            {nestedItems.map((nested, ni) => {
                                                const normalizedNested = normalizeMenuItem(nested);
                                                const nestedSlug = normalizedNested.url || normalizedNested.slug || '#';
                                                const nestedUrl = nestedSlug.startsWith('http') || nestedSlug === '#' ? nestedSlug : (nestedSlug.startsWith('/') ? nestedSlug : `/${nestedSlug}`);
                                                return (
                                                    <li key={ni}>
                                                        <Link className="dropdown-item" href={nestedUrl} target={normalizedNested.openInNewTab ? "_blank" : "_self"}>
                                                            {normalizedNested.title}
                                                        </Link>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </li>
                                );
                            }
                            const subSlug = normalizedSub.url || normalizedSub.slug || '#';
                            const subUrl = subSlug.startsWith('http') || subSlug === '#' ? subSlug : (subSlug.startsWith('/') ? subSlug : `/${subSlug}`);
                            return (
                                <li key={i}>
                                    <Link className="dropdown-item" href={subUrl} target={normalizedSub.openInNewTab ? "_blank" : "_self"}>
                                        {normalizedSub.title}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </li>
            );
        }

        // Handle Component: Navigation.mega-menu
        if (component === 'navigation.mega-menu') {
            const sections = data.sections || [];
            
            // Auto-populate from categories API when no sections are configured
            if (sections.length === 0 && categoryTree.length > 0) {
                return (
                    <li className={`nav-item dropdown mega-menu-content ${visibilityClass}`} key={index}>
                        <Link className="nav-link dropdown-toggle" href="#" id={`mega-${index}`} data-bs-toggle="dropdown" aria-expanded="false">
                            {data.title}
                        </Link>
                        <ul className="dropdown-menu mega-menu p-3 megamenu-content" aria-labelledby={`mega-${index}`}>
                            <li>
                                <div className="row">
                                    {categoryTree.map((parent, i) => (
                                        <div className="col-menu col-md-3" key={i}>
                                            <h6 className="title" style={megaHeadingStyle}>
                                                <Link href={`/${parent.slug}`} style={{ color: '#e6005c', ...(megaHeadingStyle || {}) }}>{parent.name}</Link>
                                            </h6>
                                            <div className="content">
                                                <ul className="menu-col">
                                                    {(parent.children || []).map((child, j) => (
                                                        <li key={j}>
                                                            <Link href={`/${child.slug}`} style={megaItemStyle}>
                                                                {child.name}
                                                            </Link>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </li>
                        </ul>
                    </li>
                );
            }

            // Manual sections from CMS
            return (
                <li className={`nav-item dropdown mega-menu-content ${visibilityClass}`} key={index}>
                    <Link className="nav-link dropdown-toggle" href="#" id={`mega-${index}`} data-bs-toggle="dropdown" aria-expanded="false">
                        {data.title}
                    </Link>
                    <ul className="dropdown-menu mega-menu p-3 megamenu-content" aria-labelledby={`mega-${index}`}>
                        <li>
                            <div className="row">
                                {sections.map((section, i) => (
                                    <div className="col-menu col-md-3" key={i}>
                                        <h6 className="title" style={megaHeadingStyle}>{section.heading}</h6>
                                        <div className="content">
                                            <ul className="menu-col">
                                                {section.links?.map((link, j) => {
                                                    const linkSlug = link.url || '#';
                                                    const linkUrl = linkSlug.startsWith('http') || linkSlug === '#' ? linkSlug : (linkSlug.startsWith('/') ? linkSlug : `/${linkSlug}`);
                                                    return (
                                                        <li key={j}>
                                                            <Link href={linkUrl} className="d-flex align-items-center gap-2" style={megaItemStyle}>
                                                                {link.icon && <img src={getStrapiMedia(link.icon)} alt="" style={{ width: '16px', height: '16px' }} />}
                                                                <div>
                                                                    <div className={isBanglaLocale ? '' : 'fw-bold'} style={megaItemStyle}>{link.title}</div>
                                                                    {link.description && <small className="text-muted d-block" style={{ fontSize: '11px', lineHeight: '1.2' }}>{link.description}</small>}
                                                                </div>
                                                            </Link>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </li>
                    </ul>
                </li>
            );
        }

        // Handle Component: Navigation.video-menu
        if (component === 'navigation.video-menu') {
            const videos = data.videos || [];
            return (
                <li className={`nav-item dropdown mega-menu-content ${visibilityClass}`} key={index}>
                    <Link className="nav-link dropdown-toggle" href="#" id={`megavideo-${index}`} data-bs-toggle="dropdown" aria-expanded="false">
                        {data.title}
                    </Link>
                    <ul className="dropdown-menu mega-menu p-3 megamenu-content" aria-labelledby={`megavideo-${index}`}>
                        <li className="g-3 row">
                            {videos.slice(0, 5).map((video, vIndex) => {
                                const videoSlug = video.url || '#';
                                const videoUrl = videoSlug.startsWith('http') || videoSlug === '#' ? videoSlug : (videoSlug.startsWith('/') ? videoSlug : `/${videoSlug}`);
                                
                                return (
                                    <div className="col-menu-video col-md-3" key={vIndex}>
                                        <Link className="video-nav-item" href={videoUrl}>
                                            <div className="img-wrapper">
                                                <img
                                                    src={getStrapiMedia(video.thumbnail) || "/assets/images/gallery-235x160-1.jpg"}
                                                    alt={video.title}
                                                    className="img-fluid"
                                                />
                                                <div className="link-icon">
                                                    <i className="ti ti-video-camera" />
                                                </div>
                                            </div>
                                            <h4>
                                                {video.title}
                                            </h4>
                                        </Link>
                                    </div>
                                );
                            })}
                        </li>
                    </ul>
                </li>
            );
        }

        // Fallback for old menu items structure (backward compatibility)
        const children = data.menu_items?.data || [];
        const hasChildren = children.length > 0;
        const slug = data.slug || '#';
        const url = slug.startsWith('http') || slug === '#' ? slug : (slug.startsWith('/') ? slug : `/${slug}`);
        const isActive = path === url;

        if (hasChildren) {
            return (
                <li className="nav-item dropdown" key={index}>
                    <Link className={`nav-link dropdown-toggle ${isActive ? 'active' : ''}`} href="#" data-bs-toggle="dropdown">
                        {data.title}
                    </Link>
                    <ul className="dropdown-menu">
                        {children.map((child, cIndex) => {
                            const childData = child.attributes || child;
                            const childSlug = childData.slug || '#';
                            const childUrl = childSlug.startsWith('http') || childSlug === '#' ? childSlug : (childSlug.startsWith('/') ? childSlug : `/${childSlug}`);
                            return (
                                <li key={cIndex}>
                                    <Link className={`dropdown-item ${path === childUrl ? 'active' : ''}`} href={childUrl}>
                                        {childData.title}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </li>
            );
        }

        return (
            <li className={`nav-item ${visibilityClass}`} key={index}>
                <Link className={`nav-link ${isActive ? 'active' : ''}`} href={url}>
                    {data.title}
                </Link>
            </li>
        );
    };

    const renderDate = () => {
        if (!currentDate) return null;
        const parts = currentDate.split(', ');
        if (parts.length > 1) {
            const dayLabel = locale === 'en' ? parts[0].toUpperCase() : parts[0];
            return (
                <>
                    <span style={{ color: '#e6005c', fontSize: locale === 'en' ? '1.12em' : '1.25em' }}>{dayLabel}</span>
                    <span className="date-inline-separator">, </span>
                    <br className="date-line-break" />
                    {parts.slice(1).join(', ')}
                </>
            );
        }
        return currentDate;
    };

    const normalizedMenuItems = normalizeMenuCollection(menuItems);
    const normalizedMobileMenuItems = normalizeMenuCollection(mobileMenuItems);

    const fallbackMenuItems = categoryTree.slice(0, 10).map((cat) => ({
        title: cat?.name || '',
        url: cat?.slug ? `/${cat.slug}` : '#',
    }));

    const desktopMenuItems = normalizedMenuItems.length > 0 ? normalizedMenuItems : fallbackMenuItems;

    // Build title→URL lookup from desktop menu and categories to resolve '#' URLs in mobileMenu
    const urlByTitle = {};
    normalizedMenuItems.forEach((item) => {
        const t = (item?.title || '').trim().toLowerCase();
        const u = item?.url || item?.slug;
        if (t && u && u !== '#') urlByTitle[t] = u;
    });
    categoryTree.forEach((cat) => {
        const t = (cat?.name || '').trim().toLowerCase();
        if (t && cat?.slug) urlByTitle[t] = `/${cat.slug}`;
    });

    const resolvedMobileMenuItems = normalizedMobileMenuItems.map((item) => {
        if (item?.url && item.url !== '#') return item;
        const resolved = urlByTitle[(item?.title || '').trim().toLowerCase()];
        return resolved ? { ...item, url: resolved } : item;
    });

    const mobileNavItems = resolvedMobileMenuItems.length > 0 ? resolvedMobileMenuItems : desktopMenuItems;

    const normalizeMenuUrl = (slug) => {
        const normalizedSlug = normalizeMenuPath(slug);
        if (!normalizedSlug) return '#';
        return normalizedSlug.startsWith('http') || normalizedSlug === '#'
            ? normalizedSlug
            : (normalizedSlug.startsWith('/') ? normalizedSlug : `/${normalizedSlug}`);
    };

    const createQuickMenuEntry = (title, slug, openInNewTab, key) => {
        if (!title) return null;
        const url = normalizeMenuUrl(slug || '#');
        return {
            key,
            title,
            url,
            openInNewTab: !!openInNewTab,
            active: url !== '#' && path === url,
        };
    };

    const extractDropdownPanelItems = (item, index) => {
        const data = normalizeMenuItem(item);
        const component = data?.__component;

        if (component === 'navigation.dropdown-menu') {
            const subMenus = data.subMenus || [];
            return subMenus.flatMap((sub, subIndex) => {
                if (sub.__component === 'navigation.dropdown-header') {
                    return [];
                }

                if (sub.__component === 'navigation.nested-dropdown') {
                    const children = (sub.subMenus || []).map((nested, nestedIndex) =>
                        createQuickMenuEntry(
                            nested.title,
                            nested.url || nested.slug,
                            nested.openInNewTab,
                            `mobile-quick-${index}-${subIndex}-${nestedIndex}`
                        )
                    ).filter(Boolean);

                    if (children.length === 0) {
                        return [];
                    }

                    return [{
                        type: 'group',
                        key: `mobile-quick-group-${index}-${subIndex}`,
                        title: sub.title,
                        children,
                        active: children.some((child) => child.active),
                    }];
                }

                return [{
                    type: 'link',
                    ...createQuickMenuEntry(
                        sub.title,
                        sub.url || sub.slug,
                        sub.openInNewTab,
                        `mobile-quick-${index}-${subIndex}`
                    ),
                }].filter(Boolean);
            }).filter(Boolean);
        }

        if (component === 'navigation.mega-menu') {
            return (data.sections || []).flatMap((section, sectionIndex) =>
                (section.links || []).map((link, linkIndex) => ({
                    type: 'link',
                    ...createQuickMenuEntry(
                        link.title,
                        link.url || link.slug,
                        link.openInNewTab,
                        `mobile-quick-${index}-${sectionIndex}-${linkIndex}`
                    ),
                }))
            ).filter(Boolean);
        }

        if (component === 'navigation.video-menu') {
            return (data.videos || []).map((video, videoIndex) => ({
                type: 'link',
                ...createQuickMenuEntry(video.title, video.url || video.slug, video.openInNewTab, `mobile-quick-${index}-${videoIndex}`),
            })).filter(Boolean);
        }

        return [];
    };

    const mobileQuickMenuItems = mobileNavItems
        .map((item, index) => {
            const data = normalizeMenuItem(item);
            const component = data?.__component;

            if (!data?.title || component === 'navigation.menu-button') {
                return null;
            }

            if (component === 'navigation.base-link' || !component) {
                return {
                    type: 'link',
                    ...createQuickMenuEntry(data.title, data.url || data.slug, data.openInNewTab, `mobile-quick-${index}`),
                };
            }

            const panelItems = extractDropdownPanelItems(item, index);

            if (panelItems.length === 0) {
                return {
                    type: 'link',
                    ...createQuickMenuEntry(data.title, data.url || data.slug, data.openInNewTab, `mobile-quick-${index}`),
                };
            }

            return {
                type: 'dropdown',
                key: `mobile-quick-${index}`,
                title: data.title,
                panelItems,
                active: panelItems.some((panelItem) => panelItem.active || panelItem.children?.some((child) => child.active)),
            };
        })
        .filter(Boolean);

    const activeMobileQuickDropdown = mobileQuickMenuItems.find(
        (item) => item.type === 'dropdown' && item.key === openMobileQuickDropdownKey
    );

    return (
        <>
            <header className={`main-header header-locale-${locale} home-nine`}>
                {/* START HEADER TOP */}
                <div className="header-top border-bottom" style={{ height: '34px', display: 'flex', alignItems: 'center' }}>
                    <div className="container h-100">
                        <div className="row h-100 align-items-center">
                            <div className="col h-100 d-flex align-items-center">
                                {/* Start top left menu */}
                                <div className="d-flex top-left-menu">
                                    <ul className="align-items-center d-flex flex-wrap">
                                        {headerTopData?.socialLinks?.length > 0 && (
                                        <li>
                                            {/* Start header social */}
                                            <div className="header-social">
                                                <ul className="align-items-center d-flex gap-2">
                                                    {headerTopData.socialLinks.map((item, i) => (
                                                    <li key={i}>
                                                        <Link href={item.url || '#'} target="_blank">
                                                            <i className={`fab fa-${item.icon}`} />
                                                        </Link>
                                                    </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            {/* End of /. header social */}
                                        </li>
                                        )}
                                        {headerTopData?.leftMenu?.map((item, i) => (
                                        <li className="d-none d-sm-block" key={i}>
                                            <Link href={item.url || "#"}>
                                                {item.icon && (
                                                    <i className={`fa fa-${item.icon}`} title={item.label}></i>
                                                )}
                                                <span>{item.label}</span>
                                            </Link>
                                        </li>
                                        ))}
                                    </ul>
                                </div>
                                {/* End of /. top left menu */}
                            </div>
                            {/* Language Switcher - Mobile Only (right) */}
                            <div className="col-auto h-100 d-flex d-lg-none align-items-center ms-auto me-2">
                                <div className="dropdown language-dropdown">
                                    <button className="btn p-0 dropdown-toggle d-flex align-items-center gap-1" type="button" data-bs-toggle="dropdown" aria-expanded="false" style={{ color: '#fff', fontSize: '0.75rem', letterSpacing: '0.4px', textTransform: 'uppercase' }}>
                                        <i className="fa-solid fa-earth-americas" />
                                        <span className="fw-semibold">{locale === 'en' ? 'English' : 'বাংলা'}</span>
                                    </button>
                                    <ul className="dropdown-menu dropdown-menu-end">
                                        <li><a className={`dropdown-item ${locale === 'bn' ? 'active' : ''}`} href="/lang/bn"><span className="language-text">বাংলা</span></a></li>
                                        <li><a className={`dropdown-item ${locale === 'en' ? 'active' : ''}`} href="/lang/en"><span className="language-text">English</span></a></li>
                                    </ul>
                                </div>
                            </div>
                            {/* end of /. Language Switcher */}
                            {/* Language Switcher - Desktop */}
                            <div className={`col-auto h-100 d-none d-lg-flex align-items-center ${headerTopData?.rightMenu?.length > 0 ? '' : 'ms-auto'}`}>
                                <div className="dropdown language-dropdown">
                                    <button className="btn p-0 dropdown-toggle d-flex align-items-center gap-1" type="button" data-bs-toggle="dropdown" aria-expanded="false" style={{ color: '#fff', fontSize: '0.781rem', letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                                        <i className="fa-solid fa-earth-americas" />
                                        <span className="fw-semibold">{locale === 'en' ? 'English' : 'বাংলা'}</span>
                                    </button>
                                    <ul className="dropdown-menu dropdown-menu-end">
                                        <li><a className={`dropdown-item ${locale === 'bn' ? 'active' : ''}`} href="/lang/bn"><span className="language-text">বাংলা</span></a></li>
                                        <li><a className={`dropdown-item ${locale === 'en' ? 'active' : ''}`} href="/lang/en"><span className="language-text">English</span></a></li>
                                    </ul>
                                </div>
                            </div>
                            {/* end of /. Language Switcher */}
                            {/* Start header top right menu */}
                            {headerTopData?.rightMenu?.length > 0 && (
                            <div className="col-auto h-100 ms-auto d-flex align-items-center">
                                <div className="header-right-menu">
                                    <ul className="d-flex justify-content-end">
                                        {headerTopData.rightMenu.map((item, i) => (
                                        <li key={i}>
                                            <Link href={item.url || "#"}>
                                                {item.icon && (
                                                    <i className={`fa fa-${item.icon}`} title={item.label}></i>
                                                )}
                                                <span>{item.label}</span>
                                            </Link>
                                        </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                            )}
                            {/* end of /. header top right menu */}
                        </div>
                        {/* end of /. row */}
                    </div>
                    {/* end of /. container */}
                </div>
                {/* END HEADER TOP */}

                {/* START MIDDLE SECTION */}
                {hideMiddleHeader || path.includes('/article/') ? (
                    <div className="d-md-block d-none header-mid pt-2 pb-2">
                        <div className="container">
                            <div className="align-items-center row">
                                <div className="col-sm-4">
                                    <Link href={locale === 'en' ? '/en' : '/'} className="header-logo">
                                        <img
                                            src={headerLogo || "/assets/images/logo.png"}
                                            className="img-fluid header-logo"
                                            alt="Logo"
                                            style={{ width: '180px', height: '45px', objectFit: 'contain' }}
                                        />
                                    </Link>
                                </div>
                                <div className="col-sm-8 text-end">
                                    {(adsData?.headerBanner?.url || adsData?.headerBanner?.data?.attributes?.url) && (
                                        <Link href={adsData?.headerBannerLink || '#'}>
                                            <img
                                                src={getStrapiMedia(adsData?.headerBanner)}
                                                alt="Header Banner"
                                                style={{ width: '728px', height: '90px', objectFit: 'cover' }}
                                                className="img-fluid"
                                            />
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="d-md-block d-none header-mid" style={{height : "96px"}}>
                        <div className="container h-100">
                            <div className="align-items-center row justify-content-center h-100">
                                <div className="col">
                                    <div className="hstack gap-3">
                                        <div id="nav-icon" className={isSidebarActive ? 'open' : ''}>
                                            <span /> <span /> <span />
                                        </div>
                                        <div className="vr" />
                                        <span className="fw-semibold text-uppercase menu-text">All Section</span>
                                    </div>
                                </div>
                                <div className="col-auto">
                                    <div className="align-items-center d-flex gap-3">
                                        <div className="fs-5 fw-semibold weather-text d-flex align-items-center gap-2">
                                            {getWeatherIcon(weather.icon)} {weatherTempText}{weatherUnitText}
                                        </div>
                                        <Link href={locale === 'en' ? '/en' : '/'} className="header-logo" >
                                            <img 
                                                src={headerLogo || "/assets/images/logo.png"} 
                                                alt="Logo" 
                                                style={{ width: '210px', height: '56px', objectFit: 'contain' }}
                                            />
                                        </Link>
                                        <div className="dropdown language-dropdown">
                                            <button className="btn p-0 dropdown-toggle d-flex align-items-center gap-2" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                                                <i className="fa-solid fa-earth-americas" />
                                                <div className="fw-semibold text-uppercase" style={{ fontSize: '13px' }}>{locale === 'en' ? 'En' : 'Bn'}</div>
                                            </button>
                                            <ul className="dropdown-menu">
                                                <li><a className={`dropdown-item ${locale === 'bn' ? 'active' : ''}`} href="/lang/bn"><span className="language-text">Bangla</span></a></li>
                                                <li><a className={`dropdown-item ${locale === 'en' ? 'active' : ''}`} href="/lang/en"><span className="language-text">English</span></a></li>
                                            </ul>
                                        </div>
                                    </div>
                                </div>
                                <div className={`col text-end date-text ${locale === 'bn' ? 'date-text-bn text-uppercase' : 'date-text-en'}`}>{renderDate()}</div>
                            </div>
                        </div>
                    </div>
                )}

                {/* START NAVIGATION */}
                <style dangerouslySetInnerHTML={{ __html: `
                    .custom-navbar .nav-link {
                        padding-top: 0 !important;
                        padding-bottom: 0 !important;
                        display: flex !important;
                        align-items: center !important;
                        height: 51px !important; /* menyesuaikan tinggi 53px dikurangi border 2px */
                    }
                    .custom-navbar .navbar-nav {
                        margin-bottom: 0 !important;
                    }
                    @media (max-width: 991.98px) {
                        .custom-navbar .dropdown-menu .dropdown-item:hover,
                        .custom-navbar .dropdown-menu .dropdown-item:focus,
                        .custom-navbar .dropdown-menu .dropdown-item:active,
                        .custom-navbar .dropdown-item.active {
                            color: #eb0254 !important;
                        }
                        .dropdown-menu li:hover > .dropdown-item {
                            color: #eb0254 !important;
                        }
                        [data-theme=skin-dark] .custom-navbar .dropdown-menu .dropdown-item:hover,
                        [data-theme=skin-dark] .custom-navbar .dropdown-menu .dropdown-item:focus,
                        [data-theme=skin-dark] .custom-navbar .dropdown-menu .dropdown-item:active,
                        [data-theme=skin-dark] .custom-navbar .dropdown-item.active,
                        [data-theme=skin-dark] .dropdown-menu li:hover > .dropdown-item {
                            color: #ffffff !important;
                        }
                    }
                ` }} />
                <nav 
                    className="custom-navbar navbar navbar-expand-lg sticky-top flex-column no-logo border-top border-bottom"
                    style={{ minHeight: '53.61px', maxHeight: '53.61px', padding: 0 }}
                >
                    <div className={`fullscreen-search-overlay ${isSearchOpen ? 'fullscreen-search-overlay-show' : ''}`} >
                        <Link href="#" className="fullscreen-close" onClick={handleCloseButtonClick} id="fullscreen-close-button"><i className="ti ti-close" /></Link>
                        <div id="fullscreen-search-wrapper">
                            <form onSubmit={handleSearchSubmit} id="fullscreen-searchform">
                                <input 
                                    type="text" 
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Type keyword(s) here" 
                                    id="fullscreen-search-input" 
                                />
                                <i className="ti ti-search fullscreen-search-icon" onClick={handleSearchSubmit}>
                                    <input value="" type="submit" style={{ display: 'none' }} />
                                </i>
                            </form>
                        </div>
                    </div>
                    <div className="container position-relative">
                        <div className="d-md-none flex-grow-1 ps-2 mobile-header-brand">
                            <Link className="navbar-brand d-block mobile-header-brand__logo" href={locale === 'en' ? '/en' : '/'}>
                                <img 
                                    src={headerLogo || "/assets/images/logo.png"} 
                                    alt="Logo" 
                                    style={{ width: '136px', height: '34px', objectFit: 'contain' }}
                                />
                                {(locale === 'bn' || locale === 'en') && (
                                    <div className="mobile-logo-tagline">
                                        {locale === 'en' ? 'Always in Search of Truth' : 'সত্যের সাথে, সত্যের পথে'}
                                    </div>
                                )}
                            </Link>
                            <div className={`date-text-mobile fw-medium ${locale === 'bn' ? 'date-text-bn' : ''}`}>
                                {renderDate()}
                            </div>
                        </div>
                        <div className="d-lg-none ms-auto mobile-header-actions">
                            <button type="button" className="btn btn-search_two ms-0" onClick={handleSearchButtonClick}><i className="fa fa-search" /></button>
                            <div className="mobile-header-actions__theme"><ThemeChanger /></div>
                            <button className="navbar-toggler ms-0" type="button" data-bs-toggle="collapse" data-bs-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="Toggle navigation">
                                <span className="navbar-toggler-icon" />
                            </button>
                        </div>
                        {mobileQuickMenuItems.length > 0 && (
                            <div className="d-lg-none mobile-quick-menu" aria-label="Mobile quick menu" suppressHydrationWarning>
                                <div className="mobile-quick-menu__bar">
                                    {mobileQuickMenuItems.map((item) => (
                                        item.type === 'dropdown' ? (
                                            <div key={item.key} className="mobile-quick-menu__dropdown">
                                                <button
                                                    type="button"
                                                    className={`mobile-quick-menu__link mobile-quick-menu__toggle ${item.active ? 'is-active' : ''}`}
                                                    onClick={() => {
                                                        setOpenMobileQuickDropdownKey((current) => {
                                                            const nextKey = current === item.key ? null : item.key;
                                                            setOpenMobileQuickSubmenuKey(null);
                                                            return nextKey;
                                                        });
                                                    }}
                                                    aria-expanded={openMobileQuickDropdownKey === item.key}
                                                >
                                                    {item.title}
                                                    <i className={`fa-solid ${openMobileQuickDropdownKey === item.key ? 'fa-angle-up' : 'fa-angle-down'}`} />
                                                </button>
                                            </div>
                                        ) : (
                                            <Link
                                                key={item.key}
                                                href={item.url}
                                                target={item.openInNewTab ? '_blank' : '_self'}
                                                className={`mobile-quick-menu__link ${item.active ? 'is-active' : ''}`}
                                            >
                                                {item.title}
                                            </Link>
                                        )
                                    ))}
                                </div>
                                {activeMobileQuickDropdown && (
                                    <div className="mobile-quick-menu__panel">
                                        {activeMobileQuickDropdown.panelItems.map((panelItem) => (
                                            panelItem.type === 'group' ? (
                                                <div key={panelItem.key} className="mobile-quick-menu__group">
                                                    <button
                                                        type="button"
                                                        className={`mobile-quick-menu__group-toggle ${panelItem.active ? 'is-active' : ''}`}
                                                        onClick={() => setOpenMobileQuickSubmenuKey((current) => current === panelItem.key ? null : panelItem.key)}
                                                        aria-expanded={openMobileQuickSubmenuKey === panelItem.key}
                                                    >
                                                        <span>{panelItem.title}</span>
                                                        <i className={`fa-solid ${openMobileQuickSubmenuKey === panelItem.key ? 'fa-angle-down' : 'fa-angle-right'}`} />
                                                    </button>
                                                    {openMobileQuickSubmenuKey === panelItem.key && (
                                                        <div className="mobile-quick-menu__group-panel">
                                                            {panelItem.children.map((child) => (
                                                                <Link
                                                                    key={child.key}
                                                                    href={child.url}
                                                                    target={child.openInNewTab ? '_blank' : '_self'}
                                                                    className={`mobile-quick-menu__child-link ${child.active ? 'is-active' : ''}`}
                                                                    onClick={() => {
                                                                        setOpenMobileQuickDropdownKey(null);
                                                                        setOpenMobileQuickSubmenuKey(null);
                                                                    }}
                                                                >
                                                                    {child.title}
                                                                </Link>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <Link
                                                    key={panelItem.key}
                                                    href={panelItem.url}
                                                    target={panelItem.openInNewTab ? '_blank' : '_self'}
                                                    className={`mobile-quick-menu__panel-link ${panelItem.active ? 'is-active' : ''}`}
                                                    onClick={() => {
                                                        setOpenMobileQuickDropdownKey(null);
                                                        setOpenMobileQuickSubmenuKey(null);
                                                    }}
                                                >
                                                    {panelItem.title}
                                                </Link>
                                            )
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        <div className={`collapse navbar-collapse`} id="navbarSupportedContent">
                            <div className="align-items-center border-bottom d-flex d-lg-none  justify-content-between mb-3 navbar-collapse__header pb-3">
                                <div className="collapse-brand flex-shrink-0">
                                    <Link href={locale === 'en' ? '/en' : '/'}>
                                        <img 
                                            src={headerLogo || "/assets/images/logo.png"} 
                                            alt="Logo" 
                                            style={{ width: '150px', height: '40px', objectFit: 'contain' }}
                                        />
                                    </Link>
                                </div>
                                <div className="flex-grow-1 ms-3 text-end">
                                    <button type="button" className="bg-transparent border-0 collapse-close p-0 position-relative" data-bs-toggle="collapse" data-bs-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="Toggle navigation">
                                        <span /> <span />
                                    </button>
                                </div>
                            </div>
                            
                            {/* Dynamic Menu Items */}
                            <ul className="navbar-nav" ref={navbarNavRef}>
                                {/* Desktop Menu - Hidden on mobile */}
                                {desktopMenuItems.map((item, index) => renderMenuItem(item, index, "d-none d-lg-block"))}
                                
                                {/* Mobile Menu - Only shown on mobile view */}
                                {mobileNavItems.map((item, index) => renderMenuItem(item, index, "d-lg-none"))}
                            </ul>
                        </div>
                        <div className="w-100 w-lg-auto d-none d-lg-flex">
                            <div className='d-flex align-items-center gap-3'>
                                <button type="button" className="btn btn-search_two ms-auto" onClick={handleSearchButtonClick} ><i className="fa fa-search fa-lg" /></button>
                                <ThemeChanger />
                            </div>
                        </div>
                    </div>
                </nav>

                {/* START SIDEBAR */}
                <nav id="sidebar" className={isSidebarActive ? "active p-4" : "p-4"} >
                    <div id="dismiss" onClick={closeSidebar}>
                        <i className="fas fa-arrow-left" />
                    </div>
                    <div className="d-flex flex-column h-100">
                        <div className="">
                            <Link href={locale === 'en' ? '/en' : '/'} className="d-inline-block my-3">
                                {sidebarData?.logo ? (
                                    <img src={getStrapiMedia(sidebarData.logo)} alt="Sidebar Logo" height={50} />
                                ) : globalSettings?.data?.attributes?.favicon?.data ? (
                                    <img src={getStrapiMedia(globalSettings.data.attributes.favicon)} alt={globalSettings?.data?.attributes?.siteName || "Logo"} height={50} />
                                ) : (
                                    <img src="/assets/images/logo-white.png" alt="Logo" height={50} />
                                )}
                            </Link>
                            <p className="sidebar-description">
                                {sidebarData?.description || globalSettings?.data?.attributes?.siteDescription || "It is a long established fact that a reader will be distracted by the readable content of a page when looking at its layout."}
                            </p>
                        </div>
                        <ul className="nav d-block flex-column my-4">
                            {sidebarMenuItems.length > 0 ? (
                                sidebarMenuItems.map((item, index) => {
                                    const data = item.attributes || item;
                                    const title = data.title;
                                    const url = data.url || '#';
                                    const finalUrl = url.startsWith('http') || url === '#' ? url : (url.startsWith('/') ? url : `/${url}`);

                                    return (
                                        <li className="nav-item" key={data.id || index}>
                                            <div className="d-flex align-items-center justify-content-between">
                                                <Link
                                                    className="nav-link flex-grow-1"
                                                    href={finalUrl}
                                                    onClick={closeSidebar}
                                                    style={{ fontSize: '22px', fontWeight: 400, lineHeight: 1.4 }}
                                                >
                                                    {title}
                                                </Link>
                                            </div>
                                        </li>
                                    );
                                })
                            ) : (
                                <li className="nav-item"><span className="nav-link">No menu item</span></li>
                            )}
                        </ul>
                    </div>
                </nav>
                <div className={`overlay ${isOverlayActive ? 'active' : ''}`} onClick={closeSidebar} />
            </header>
        </>
    );
};

export default Header;