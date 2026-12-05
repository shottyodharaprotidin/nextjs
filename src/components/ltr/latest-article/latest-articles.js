"use client";

import Link from "@/components/locale-link";
import ImageWithFallback from "@/components/ui/ImageWithFallback";
import { getStrapiMedia } from "@/lib/strapi";

function SkeletonItem() {
  return (
    <div className="news-list-item articles-list enterprise-skeleton-card">
      <div className="enterprise-skeleton-image" />
      <div className="post-info-2">
        <div className="enterprise-skeleton-line enterprise-skeleton-line-lg" />
        <div className="enterprise-skeleton-line" />
        <div className="enterprise-skeleton-line enterprise-skeleton-line-sm" />
      </div>
    </div>
  );
}

const LatestArticles = ({ articles = [], isLoading = false, title = "Latest Articles" }) => {
  if (isLoading) {
    return (
      <div className="post-inner">
        <div className="post-head">
          <h2 className="title">{title}</h2>
        </div>
        <div className="post-body">
          {[1, 2, 3].map((item) => (
            <SkeletonItem key={item} />
          ))}
        </div>
      </div>
    );
  }

  if (!articles.length) return null;

  return (
    <div className="post-inner">
      <div className="post-head">
        <h2 className="title">{title}</h2>
      </div>
      <div className="post-body">
        {articles.slice(0, 3).map((article) => {
          const data = article.attributes || article;
          return (
            <div className="news-list-item articles-list" key={article.id || data.documentId || data.slug}>
              <div className="img-wrapper">
                <Link href={data.slug ? `/article/${data.slug}` : "#"} className="thumb">
                  <ImageWithFallback src={getStrapiMedia(data.cover, null, ['small', 'medium'])} alt={data.title || "Article"} className="img-fluid w-100 object-fit-cover" sizes="(max-width: 767px) 50vw, (max-width: 1199px) 33vw, 240px" />
                </Link>
              </div>
              <div className="post-info-2">
                <h4>
                  <Link href={data.slug ? `/article/${data.slug}` : "#"} className="title">
                    {data.title}
                  </Link>
                </h4>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LatestArticles;
