"use client";

/**
 * Print-ready, evidence-style copy of an article.
 *
 * Rendered (client-side only) into a portal on <body>. It is hidden on screen;
 * during printing, article-print.css hides everything else so only this
 * document is printed — whether the reader uses the Print button or Ctrl+P.
 * It records where and when the article was published and when the copy was
 * printed, so the printout can be cited and verified against the live URL.
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import qrcode from "qrcode-generator";
import StrapiBlocks from "@/components/article/strapi-blocks";
import { getStrapiMedia, SITE_URL, toBengaliNumber } from "@/lib/strapi";
import { localizePath } from "@/lib/locale-path";
import { useHeaderData } from "@/lib/HeaderDataContext";
import "./article-print.css";

const LABELS = {
  bn: {
    print: "প্রিন্ট",
    printTitle: "সংবাদটি প্রিন্ট করুন",
    docLabel: "প্রকাশিত সংবাদের মুদ্রিত অনুলিপি",
    category: "বিভাগ",
    author: "প্রতিবেদক",
    published: "প্রকাশের সময়",
    updated: "সর্বশেষ হালনাগাদ",
    url: "সংবাদের লিংক",
    id: "সংবাদ আইডি",
    printedAt: "মুদ্রণের সময়",
    qrCaption: "যাচাই করতে স্ক্যান করুন",
    siteName: "সত্যধারা প্রতিদিন",
    note: (site) =>
      `এই অনুলিপিটি ${site}-এ প্রকাশিত সংবাদের মুদ্রিত রূপ। মূল সংবাদটি যাচাই করতে উপরের লিংকটি ব্যবহার করুন।`,
    rights: (year, site) => `© ${year} ${site}। সর্বস্বত্ব সংরক্ষিত।`,
  },
  en: {
    print: "Print",
    printTitle: "Print this article",
    docLabel: "Printed copy of published article",
    category: "Category",
    author: "Author",
    published: "Published",
    updated: "Last updated",
    url: "Article URL",
    id: "Article ID",
    printedAt: "Printed on",
    qrCaption: "Scan to verify",
    siteName: "Shottyodhara Protidin",
    note: (site) =>
      `This document is a printed copy of an article published on ${site}. Use the URL above to verify it against the original.`,
    rights: (year, site) => `© ${year} ${site}. All rights reserved.`,
  },
};

const getLabels = (locale) => (locale === "en" ? LABELS.en : LABELS.bn);

// Full date and 24-hour time in Bangladesh time, e.g.
//   bn: "শুক্রবার, ৪ ডিসেম্বর, ২০২৬ — সময় ১৭:০৬ (GMT+6)"
//   en: "Friday, 4 December 2026 — 17:06 (GMT+6)"
function formatDateTime(value, locale) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const intlLocale = locale === "en" ? "en-GB" : "bn-BD";
  const day = new Intl.DateTimeFormat(intlLocale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Dhaka",
  }).format(date);
  const time = new Intl.DateTimeFormat(intlLocale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Dhaka",
  }).format(date);
  return locale === "en"
    ? `${day} — ${time} (GMT+6)`
    : `${day} — সময় ${time} (GMT+6)`;
}

// QR code (SVG) for the article URL, generated locally — the URL is never sent
// to a third-party service. Error correction "M" survives normal print wear.
function buildQrSvg(text) {
  try {
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch {
    return null;
  }
}

/**
 * Print the article. Images in the hidden print copy may be lazy-loaded and not
 * fetched yet, so switch them to eager and wait (max 4 s) before opening the
 * print dialog.
 */
export async function printArticle() {
  const root = typeof document !== "undefined" && document.getElementById("article-print-view");
  if (root) {
    const images = Array.from(root.querySelectorAll("img"));
    images.forEach((img) => {
      img.loading = "eager";
    });
    const pending = images
      .filter((img) => !img.complete)
      .map((img) => new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      }));
    if (pending.length) {
      await Promise.race([Promise.all(pending), new Promise((r) => setTimeout(r, 4000))]);
    }
  }
  window.print();
}

export function PrintButton({ locale = "bn" }) {
  const L = getLabels(locale);
  return (
    <button
      type="button"
      className="article-print-btn"
      onClick={printArticle}
      title={L.printTitle}
      aria-label={L.printTitle}
    >
      <i className="fa-solid fa-print" aria-hidden="true" /> <span>{L.print}</span>
    </button>
  );
}

export default function ArticlePrintView({ article, locale = "bn", siteName }) {
  const [mounted, setMounted] = useState(false);
  const [printedAt, setPrintedAt] = useState(null);
  const headerData = useHeaderData();

  useEffect(() => {
    setMounted(true);
    setPrintedAt(new Date());
    // Ctrl+P / browser menu: stamp the actual print time.
    const onBeforePrint = () => setPrintedAt(new Date());
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, []);

  if (!mounted || !article) return null;

  const L = getLabels(locale);
  const data = article.attributes || article;
  const site = siteName || L.siteName;
  const articleUrl = `${SITE_URL}${localizePath(`/article/${data.slug}`, locale)}`;
  const domain = SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const qrSvg = buildQrSvg(articleUrl);
  const imageUrl = getStrapiMedia(data.cover, null);
  const logo = headerData?.headerLogo || "/assets/images/logo.png";
  const categoryName = data.category?.data?.attributes?.name || data.category?.name || "";
  const authorName = data.author?.data?.attributes?.name || data.author?.name || "";
  const documentId = article.documentId || data.documentId || article.id;
  const published = formatDateTime(data.publishedAt, locale);
  const updated = formatDateTime(data.updatedAt, locale);
  const showUpdated = updated && data.updatedAt && data.publishedAt
    && Math.abs(new Date(data.updatedAt) - new Date(data.publishedAt)) > 60 * 1000;

  const rows = [
    categoryName && [L.category, categoryName],
    authorName && [L.author, authorName],
    published && [L.published, published],
    showUpdated && [L.updated, updated],
    [L.url, articleUrl],
    documentId && [L.id, String(documentId)],
    printedAt && [L.printedAt, formatDateTime(printedAt, locale)],
  ].filter(Boolean);

  const view = (
    <div id="article-print-view" lang={locale === "en" ? "en" : "bn"} aria-hidden="true">
      <header className="apv-masthead">
        <div className="apv-brand">
          <img src={logo} alt={site} className="apv-logo" />
          <div className="apv-domain">{domain}</div>
        </div>
        <div className="apv-doc-label">{L.docLabel}</div>
      </header>

      <h1 className="apv-title">{data.title}</h1>

      <div className="apv-record">
        <table className="apv-meta">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {qrSvg && (
          <div className="apv-qr">
            <div className="apv-qr-code" dangerouslySetInnerHTML={{ __html: qrSvg }} />
            <div className="apv-qr-caption">{L.qrCaption}</div>
          </div>
        )}
      </div>

      {imageUrl && (
        <figure className="apv-cover">
          <img src={imageUrl} alt={data.title} />
        </figure>
      )}

      <div className="apv-content">
        <StrapiBlocks content={data.content} />
      </div>

      <footer className="apv-footer">
        <p className="apv-note">{L.note(site)}</p>
        <p className="apv-url">{articleUrl}</p>
        <p className="apv-rights">
          {L.rights(locale === "en" ? new Date().getFullYear() : toBengaliNumber(new Date().getFullYear()), site)}
        </p>
      </footer>
    </div>
  );

  return createPortal(view, document.body);
}
