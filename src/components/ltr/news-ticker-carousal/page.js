import Link from "@/components/locale-link";
import { useLanguage } from "@/lib/LanguageContext";

const dictionary = {
  en: {
    trending: "Breaking",
    now: "News",
  },
  bn: {
    trending: "ব্রেকিং নিউজ",
    now: "",
  },
};

const NewsTicker = ({ data = [], isLoading = false }) => {
  const { locale } = useLanguage();
  const t = dictionary[locale] || dictionary.bn;

  const items = data
    .map((article) => {
      const articleData = article.attributes || article;
      return {
        id: article.id,
        slug: articleData.slug || "#",
        title: (articleData.title || "").trim(),
      };
    })
    .filter((article) => article.title.length > 0);

  if (!isLoading && items.length === 0) return null;

  return (
    <div className="container">
      <div className="newstricker_inner">
        <div className={`trending ${locale === "en" ? "trending-en" : "trending-bn"}`}>
          {t.trending} {t.now}
        </div>
        <div className="news-ticker" aria-live="polite">
          {isLoading ? (
            <div className="news-ticker-track enterprise-ticker-loading" aria-busy="true">
              {[1, 2, 3, 4].map((item) => (
                <span className="item" key={item}>
                  <span className="enterprise-skeleton-line enterprise-skeleton-line-sm" />
                </span>
              ))}
            </div>
          ) : (
            <div className="news-ticker-track">
              {[0, 1].map((copyIndex) => (
                <div className="news-ticker-group" key={`copy-${copyIndex}`} aria-hidden={copyIndex === 1}>
                  {items.map((article, index) => (
                    <span className="item" key={`${copyIndex}-${article.id || index}`}>
                      <Link href={`/article/${article.slug}`}>{article.title}</Link>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NewsTicker;
