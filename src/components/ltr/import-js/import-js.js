'use client'
import { useEffect } from "react";

export default function ImportJs() {
    useEffect(() => {
        // Bootstrap JS (non-critical — load after paint)
        import("bootstrap/dist/js/bootstrap.bundle.min.js").catch((error) => {
            console.error("Failed to load Bootstrap bundle:", error);
        });

        // Defer icon CSS so they don't block the critical rendering path
        const deferCss = (href) => {
            if (document.querySelector(`link[href="${href}"]`)) return;
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = href;
            link.media = 'print';
            link.onload = () => { link.media = 'all'; };
            document.head.appendChild(link);
        };
        // These are already bundled — nothing to defer here; the CSS is inlined by Next.js
        // but we schedule Bootstrap scroll enhancement immediately
        deferCss('/_next/static/css/fontawesome.css');

        // Increase mouse wheel scroll speed
        const SCROLL_MULTIPLIER = 2.5;
        const handleWheel = (e) => {
            if (e.ctrlKey) return; // allow browser zoom
            e.preventDefault();
            window.scrollBy({
                top: e.deltaY * SCROLL_MULTIPLIER,
                left: e.deltaX * SCROLL_MULTIPLIER,
                behavior: 'auto',
            });
        };
        window.addEventListener('wheel', handleWheel, { passive: false });
        return () => window.removeEventListener('wheel', handleWheel);
    }, []);
    return null;
}
