"use client";

import Link from "@/components/locale-link";
import ImageWithFallback from "@/components/ui/ImageWithFallback";
import { getStrapiMedia } from "@/lib/strapi";

const NewsCarousal = ({ items = [], isLoading = false }) => {
  if (isLoading) {
    return (
      <div className="news-carousel-wrap enterprise-skeleton-wrap">
        {[1, 2, 3].map((item) => (
          <div className="enterprise-skeleton-card" key={item}>
            <div className="enterprise-skeleton-image" />
            <div className="enterprise-skeleton-line enterprise-skeleton-line-lg" />
          </div>
        ))}
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <div className="news-carousel-wrap">
      {items.slice(0, 6).map((item) => {
        const data = item.attributes || item;
        return (
          <article className="enterprise-card" key={item.id || data.documentId || data.slug}>
            <Link href={data.slug ? `/article/${data.slug}` : "#"} className="news-image"><ImageWithFallback src={getStrapiMedia(data.cover, null)} alt={data.title || "Article"} className="img-fluid" /></Link>
            <div className="post-text">
              <h4>
                <Link href={data.slug ? `/article/${data.slug}` : "#"}>{data.title}</Link>
              </h4>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default NewsCarousal;
