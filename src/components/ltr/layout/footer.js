"use client";
import { useState, useEffect, useRef } from 'react';
import Link from '@/components/locale-link';
import ScrollToTopUI from '../scroll-to-top/scroll-to-top';
import { useBackgroundImageLoader } from '../use-background-image/use-background-image';
import { getMenuItems, getGlobalSettings } from '@/services/globalService';
import { subscribeNewsletter } from '@/services/newsletterService';
import { getStrapiMedia, toBengaliNumber } from '@/lib/strapi';
import { useLanguage } from '@/lib/LanguageContext';
import './footer.css';

const dictionary = {
  en: {
    description: "Shottyodhara Protidin is a daily newspaper of Bangladesh, committed to neutral and objective news.",
    sections: "Sections",
    follow: "Follow us",
    newsletter: {
      title: "Newsletter",
      intro: "Get the day's top stories in your inbox.",
      placeholder: "Your email address",
      btn: "Subscribe",
      consentPrefix: "By subscribing you agree to our",
      privacy: "Privacy Policy",
      consentSuffix: ".",
      success: "Subscribed successfully!",
      duplicate: "This email is already subscribed.",
      turnstile: "Please complete the verification and try again.",
      forbidden: "Subscription is temporarily unavailable.",
      error: "Subscription failed. Please try again."
    },
    editorial: {
      editor: "Editor",
      publisher: "Publisher",
      office: "Editorial office"
    },
    copyright: (year) => `© ${year} Shottyodhara Protidin. All rights reserved.`
  },
  bn: {
    description: "সত্যধারা প্রতিদিন বাংলাদেশের একটি দৈনিক পত্রিকা, নিরপেক্ষ ও বস্তুনিষ্ঠ সংবাদ পরিবেশনে প্রতিশ্রুতিবদ্ধ।",
    sections: "সংবাদ বিভাগ",
    follow: "আমাদের অনুসরণ করুন",
    newsletter: {
      title: "নিউজলেটার",
      intro: "দিনের গুরুত্বপূর্ণ খবর পেতে আমাদের নিউজলেটারে সাবস্ক্রাইব করুন।",
      placeholder: "আপনার ইমেইল ঠিকানা",
      btn: "সাবস্ক্রাইব",
      consentPrefix: "সাবস্ক্রাইব করার মাধ্যমে আপনি আমাদের",
      privacy: "গোপনীয়তা নীতি",
      consentSuffix: "-তে সম্মত হচ্ছেন।",
      success: "সফলভাবে সাবস্ক্রাইব হয়েছে!",
      duplicate: "এই ইমেইল ইতিমধ্যে সাবস্ক্রাইব করা আছে।",
      turnstile: "যাচাইকরণ সম্পন্ন করে আবার চেষ্টা করুন।",
      forbidden: "সাবস্ক্রিপশন সাময়িকভাবে বন্ধ আছে।",
      error: "সাবস্ক্রিপশন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।"
    },
    editorial: {
      editor: "সম্পাদক",
      publisher: "প্রকাশক",
      office: "সম্পাদকীয় কার্যালয়"
    },
    copyright: (year) => `© ${toBengaliNumber(String(year))} সত্যধারা প্রতিদিন। সর্বস্বত্ব সংরক্ষিত।`
  }
};

// Demo values that shipped with the theme. They are never shown, even while
// they are still stored in Strapi.
const DEMO_VALUES = [
  /house\s*12/i, /হাউস\s*১২/, /dhanmondi\s+dhaka\s+1209/i, /ধানমন্ডি\s+ঢাকা\s+১২০৯/,
  /1712-?345678/, /১৭১২-?৩৪৫৬৭৮/, /sottyodhara/i,
];

// A CMS value worth showing. A leading label ("Editor:", "ফোন:") is removed;
// an empty remainder or a demo value counts as no value.
function realValue(value, labels = []) {
  if (!value || typeof value !== 'string') return '';
  let text = value.replace(/<[^>]*>/g, '').trim();
  for (const label of labels) {
    text = text.replace(new RegExp(`^${label}\\s*[:：]?\\s*`, 'i'), '').trim();
  }
  if (!text || DEMO_VALUES.some((re) => re.test(text))) return '';
  return text;
}

const SOCIAL_ICONS = [
  { test: /facebook\.com/i, icon: 'fa-brands fa-facebook-f', label: 'Facebook' },
  { test: /(twitter\.com|\/\/(www\.)?x\.com)/i, icon: 'fa-brands fa-x-twitter', label: 'X' },
  { test: /youtube\.com|youtu\.be/i, icon: 'fa-brands fa-youtube', label: 'YouTube' },
  { test: /instagram\.com/i, icon: 'fa-brands fa-instagram', label: 'Instagram' },
  { test: /linkedin\.com/i, icon: 'fa-brands fa-linkedin-in', label: 'LinkedIn' },
  { test: /pinterest\./i, icon: 'fa-brands fa-pinterest-p', label: 'Pinterest' },
  { test: /(rss|feed)/i, icon: 'fa-solid fa-rss', label: 'RSS' },
];

function socialIcon(url) {
  return SOCIAL_ICONS.find((s) => s.test.test(url)) || { icon: 'fa-solid fa-link', label: url };
}

const Footer = () => {
  useBackgroundImageLoader();
  const { locale } = useLanguage();
  const isBanglaLocale = (locale || '').toLowerCase().startsWith('bn');
  const t = isBanglaLocale ? dictionary.bn : dictionary.en;

  const [footerData, setFooterData] = useState(null);
  const [globalSettings, setGlobalSettings] = useState(null);
  const [footerMenuItems, setFooterMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);

  // Newsletter form state
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterMessage, setNewsletterMessage] = useState(null);
  const [newsletterSuccess, setNewsletterSuccess] = useState(false);
  const turnstileRef = useRef(null);
  const [turnstileToken, setTurnstileToken] = useState(null);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  // Load Cloudflare Turnstile script
  useEffect(() => {
    if (!turnstileSiteKey) return;
    if (document.getElementById('cf-turnstile-script')) return;
    const script = document.createElement('script');
    script.id = 'cf-turnstile-script';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, [turnstileSiteKey]);

  // Render Turnstile widget after script loads
  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return;
    const interval = setInterval(() => {
      if (window.turnstile && turnstileRef.current) {
        clearInterval(interval);
        window.turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token) => setTurnstileToken(token),
          'expired-callback': () => setTurnstileToken(null),
          theme: 'dark',
          size: 'compact',
        });
      }
    }, 200);
    return () => clearInterval(interval);
  }, [turnstileSiteKey, loading]);

  useEffect(() => {
    // Show cached footer data immediately while fresh data loads
    const CACHE_KEY = `footerData:v2:${locale}`;
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
    try {
      const cached = window.localStorage.getItem(CACHE_KEY);
      if (cached) {
        const { data, ts } = JSON.parse(cached);
        if (Date.now() - ts < CACHE_TTL && data) {
          setFooterMenuItems(data.footerMenuItems || []);
          setFooterData(data.footerData || null);
          setGlobalSettings(data.globalSettings || null);
          setLoading(false);
        }
      }
    } catch {}

    const fetchData = async () => {
      try {
        const [footerMenuResult, globalResult] = await Promise.allSettled([
          getMenuItems('footer', locale),
          getGlobalSettings(locale),
        ]);

        const footerMenuRes = footerMenuResult.status === 'fulfilled'
          ? footerMenuResult.value
          : { data: [], attributes: {} };
        const globalRes = globalResult.status === 'fulfilled'
          ? globalResult.value
          : { data: null };

        const footerItems = footerMenuRes?.data || [];
        const footerAttrs = footerMenuRes?.attributes || {};
        const globalRaw = globalRes?.data || globalRes || null;
        const globalAttrs = globalRaw?.attributes || globalRaw;

        setFooterMenuItems(footerItems);
        setFooterData(footerAttrs);
        setGlobalSettings(globalAttrs);

        try {
          window.localStorage.setItem(CACHE_KEY, JSON.stringify({
            ts: Date.now(),
            data: {
              footerMenuItems: footerItems,
              footerData: footerAttrs,
              globalSettings: globalAttrs,
            }
          }));
        } catch {}
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [locale]);

  const footerAttrs = footerData?.attributes || footerData || {};
  const categories = footerAttrs?.footerCategoryLinks || [];

  const description = globalSettings?.siteDescription || footerAttrs?.description || t.description;

  // Social profiles: the site-wide URLs first, the footer's own list otherwise.
  const globalSocialUrls = [
    globalSettings?.socialFacebookUrl,
    globalSettings?.socialTwitterUrl,
    globalSettings?.socialYoutubeUrl,
    globalSettings?.socialInstagramUrl,
    globalSettings?.socialLinkedinUrl,
    globalSettings?.socialPinterestUrl,
    globalSettings?.socialRssUrl,
  ].filter((u) => u && /^https?:\/\//i.test(u));
  const socialUrls = globalSocialUrls.length > 0
    ? globalSocialUrls
    : (footerAttrs?.socialLinks || []).map((l) => l?.url).filter((u) => u && /^https?:\/\//i.test(u));

  // Editorial details: only real values (demo text and bare labels are dropped).
  const editorName = realValue(footerAttrs?.editorialEditor, ['Editor', 'সম্পাদক']);
  const publisherName = realValue(footerAttrs?.editorialPublisher, ['Publisher', 'প্রকাশক']);
  const address = [footerAttrs?.editorialAddress1, footerAttrs?.editorialAddress2]
    .map((v) => realValue(v))
    .filter(Boolean)
    .join(' ');
  const phone = realValue(footerAttrs?.editorialPhone, ['Phone', 'ফোন']);
  const email = realValue(footerAttrs?.editorialEmail, ['Email', 'ইমেইল']);
  const hasEditorial = editorName || publisherName || address || phone || email;

  const newsletterMessages = {
    success: footerAttrs?.newsletterSuccessText || t.newsletter.success,
    duplicate: footerAttrs?.newsletterDuplicateText || t.newsletter.duplicate,
    turnstile: footerAttrs?.newsletterTurnstileText || t.newsletter.turnstile,
    forbidden: footerAttrs?.newsletterForbiddenText || t.newsletter.forbidden,
    error: footerAttrs?.newsletterErrorText || t.newsletter.error,
  };

  const menuLinks = footerMenuItems
    .map((item) => {
      const data = item.attributes || item;
      const url = data.url || '#';
      const href = url.startsWith('http') || url === '#' ? url : (url.startsWith('/') ? url : `/${url}`);
      return { id: data.id, title: data.title, href };
    })
    .filter((l) => l.title);
  const privacyHref = menuLinks.find((l) => /privacy|গোপনীয়তা/i.test(`${l.title} ${l.href}`))?.href || '/privacy-policy';

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!newsletterEmail || newsletterSubmitting) return;
    setNewsletterSubmitting(true);
    setNewsletterMessage(null);
    const result = await subscribeNewsletter(newsletterEmail, 'footer', turnstileToken);
    if (result.success) {
      setNewsletterSuccess(true);
      setNewsletterMessage(newsletterMessages.success);
      setNewsletterEmail('');
      if (window.turnstile && turnstileRef.current) {
        window.turnstile.reset(turnstileRef.current);
        setTurnstileToken(null);
      }
    } else {
      setNewsletterSuccess(false);
      setNewsletterMessage(newsletterMessages[result.error] || newsletterMessages.error);
    }
    setNewsletterSubmitting(false);
  };

  const year = new Date().getFullYear();

  return (
    <>
      <ScrollToTopUI />
      <footer id="footer" className={`sp-footer ${isBanglaLocale ? 'sp-footer-bn' : 'sp-footer-en'}`}>
        <div className="container">
          <div className="sp-footer-grid">
            {/* Brand */}
            <div className="sp-footer-brand">
              <Link href={isBanglaLocale ? '/' : '/en'} className="sp-footer-logo" aria-label="Home">
                <img
                  src={getStrapiMedia(footerAttrs?.logo, "/assets/images/logo-white.png")}
                  alt={isBanglaLocale ? 'সত্যধারা প্রতিদিন' : 'Shottyodhara Protidin'}
                />
              </Link>
              <p className="sp-footer-about">{description}</p>

              {hasEditorial && (
                <dl className="sp-footer-editorial">
                  {editorName && (<div><dt>{t.editorial.editor}</dt><dd>{editorName}</dd></div>)}
                  {publisherName && (<div><dt>{t.editorial.publisher}</dt><dd>{publisherName}</dd></div>)}
                  {address && (<div><dt>{t.editorial.office}</dt><dd>{address}</dd></div>)}
                  {phone && (<div><dt><i className="fa-solid fa-phone" aria-hidden="true" /></dt><dd><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></dd></div>)}
                  {email && (<div><dt><i className="fa-regular fa-envelope" aria-hidden="true" /></dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>)}
                </dl>
              )}

              {socialUrls.length > 0 && (
                <div className="sp-footer-social" aria-label={t.follow}>
                  {socialUrls.map((url) => {
                    const s = socialIcon(url);
                    return (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>
                        <i className={s.icon} aria-hidden="true" />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sections */}
            {categories.length > 0 && (
              <nav className="sp-footer-sections" aria-label={footerAttrs?.categoryTitle || t.sections}>
                <h5 className="sp-footer-heading">{footerAttrs?.categoryTitle || t.sections}</h5>
                <ul>
                  {categories.map((cat, i) => (
                    <li key={i}>
                      <Link href={cat.url || '#'}>{cat.title || cat.attributes?.name || cat.name}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            {/* Newsletter */}
            <div className="sp-footer-newsletter">
              <h5 className="sp-footer-heading">{t.newsletter.title}</h5>
              <p className="sp-footer-muted">{t.newsletter.intro}</p>
              <form onSubmit={handleSubscribe} className="sp-footer-form">
                <input
                  type="email"
                  aria-label={t.newsletter.placeholder}
                  placeholder={t.newsletter.placeholder}
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  required
                />
                <button type="submit" disabled={newsletterSubmitting}>
                  {newsletterSubmitting ? '…' : t.newsletter.btn}
                </button>
              </form>
              {turnstileSiteKey && <div className="sp-footer-turnstile" ref={turnstileRef}></div>}
              {newsletterMessage && (
                <p className={`sp-footer-status ${newsletterSuccess ? 'is-ok' : 'is-warn'}`} role="status">
                  {newsletterMessage}
                </p>
              )}
              <p className="sp-footer-consent">
                {t.newsletter.consentPrefix}{' '}
                <Link href={privacyHref}>{t.newsletter.privacy}</Link>
                {t.newsletter.consentSuffix}
              </p>
            </div>
          </div>
        </div>

        <div className="sp-footer-bottom">
          <div className="container">
            <p className="sp-footer-copy">{t.copyright(year)}</p>
            {menuLinks.length > 0 && (
              <ul className="sp-footer-links">
                {menuLinks.map((l, i) => (
                  <li key={l.id || i}><Link href={l.href}>{l.title}</Link></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </footer>
    </>
  );
};

export default Footer;
