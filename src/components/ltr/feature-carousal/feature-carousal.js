"use client";

import Link from "@/components/locale-link";
import ImageWithFallback from "@/components/ui/ImageWithFallback";
import { getStrapiMedia } from "@/lib/strapi";

const FeatureCarousal = ({ items = [], isLoading = false }) => {
  if (isLoading) {
    return (
      <div id="featured-owl" className="enterprise-skeleton-wrap">
        {[1, 2, 3, 4].map((item) => (
          <div className="item" key={item}>
            <div className="enterprise-skeleton-image" />
            <div className="enterprise-skeleton-line enterprise-skeleton-line-sm" />
          </div>
        ))}
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <div id="featured-owl">
      {items.slice(0, 8).map((item) => {
        const data = item.attributes || item;
        return (
          <div className="item" key={item.id || data.documentId || data.slug}>
            <div className="featured-post">
              <Link href={data.slug ? `/article/${data.slug}` : "#"} className="news-image"><ImageWithFallback src={getStrapiMedia(data.cover, null, ['medium', 'small'])} alt={data.title || "Article"} className="img-fluid" sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 320px" /></Link>
              <div className="post-text">
                <h4>{data.title}</h4>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default FeatureCarousal;
