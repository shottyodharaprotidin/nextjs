"use client";
import React, { createContext, useContext, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { pathLocale } from '@/lib/locale-path';

const LanguageContext = createContext();

const normalizeLocale = (value) => (value === 'en' ? 'en' : 'bn');

// The page's address decides its language (/en/... is English; see src/proxy.js),
// and the server renders the page in it: initialLocale.
export const LanguageProvider = ({ children, initialLocale = 'bn' }) => {
    const [locale, setLocale] = useState(normalizeLocale(initialLocale));
    const pathname = usePathname();

    // The site layout (header, footer) is rendered once and kept across
    // in-app navigation. A navigation that lands in the other edition, such as a
    // link or redirect between an English and a Bangla article, reloads the page
    // so everything is in that edition's language.
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const here = window.location.pathname;
        if (pathLocale(here) === locale) {
            try { window.sessionStorage.removeItem('locale-reload'); } catch {}
            return;
        }
        // At most one reload per address, so a page can never reload in a loop.
        try {
            if (window.sessionStorage.getItem('locale-reload') === here) return;
            window.sessionStorage.setItem('locale-reload', here);
        } catch {
            return;
        }
        window.location.reload();
    }, [pathname, locale]);

    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.body.classList.remove('locale-bn', 'locale-en');
            document.body.classList.add(`locale-${locale}`);
            document.documentElement.lang = locale;
        }
    }, [locale]);

    return (
        <LanguageContext.Provider value={{ locale, setLocale }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => useContext(LanguageContext);
