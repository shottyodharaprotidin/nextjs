"use client";

import Link from "@/components/locale-link";
import ImageWithFallback from "@/components/ui/ImageWithFallback";
import { getStrapiMedia } from "@/lib/strapi";

const PopularPostSlider = ({ items = [], isLoading = false }) => {
  if (isLoading) {
    return (
      <div className="post-slider owl-theme enterprise-skeleton-wrap">
        <div className="enterprise-skeleton-image" />
        <div className="enterprise-skeleton-line enterprise-skeleton-line-lg" />
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <div className="post-slider owl-theme">
      {items.slice(0, 5).map((item) => {
        const data = item.attributes || item;
        return (
          <article className="enterprise-card" key={item.id || data.documentId || data.slug}>
            <figure>
              <Link href={data.slug ? `/article/${data.slug}` : "#"}>
                <ImageWithFallback src={getStrapiMedia(data.cover, null, ['medium', 'small'])} alt={data.title || "Article"} className="img-fluid" sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 320px" />
              </Link>
            </figure>
            <div className="post-info">
              <h3>
                <Link href={data.slug ? `/article/${data.slug}` : "#"}>{data.title}</Link>
              </h3>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default PopularPostSlider;
