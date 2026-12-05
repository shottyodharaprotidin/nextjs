"use client";

import Link from "@/components/locale-link";
import ImageWithFallback from "@/components/ui/ImageWithFallback";
import { getStrapiMedia } from "@/lib/strapi";

const RelatedArticles = ({ items = [], isLoading = false }) => {
  if (isLoading) {
    return (
      <div className="post-slider owl-theme enterprise-skeleton-wrap">
        <div className="row row-margin">
          {[1, 2, 3].map((item) => (
            <div className="col-xs-6 col-sm-4 col-md-4 col-padding" key={item}>
              <div className="enterprise-skeleton-image" />
              <div className="enterprise-skeleton-line enterprise-skeleton-line-sm" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!items.length) return null;

  return (
    <div className="post-slider owl-theme">
      <div className="row row-margin">
        {items.slice(0, 6).map((item) => {
          const data = item.attributes || item;
          return (
            <div className="col-xs-6 col-sm-4 col-md-4 col-padding" key={item.id || data.documentId || data.slug}>
              <div className="grid-item">
                <div className="grid-item-img">
                  <Link href={data.slug ? `/article/${data.slug}` : "#"}>
                    <ImageWithFallback src={getStrapiMedia(data.cover, null, ['small', 'medium'])} className="img-fluid" alt={data.title || "Article"} sizes="(max-width: 767px) 50vw, (max-width: 1199px) 33vw, 240px" />
                  </Link>
                </div>
                <h5>
                  <Link href={data.slug ? `/article/${data.slug}` : "#"} className="title">
                    {data.title}
                  </Link>
                </h5>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RelatedArticles;
