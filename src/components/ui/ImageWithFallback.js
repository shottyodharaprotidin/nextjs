"use client";

import Image from 'next/image';
import { useState } from 'react';

const PLACEHOLDER = '/assets/images/placeholder.svg';
// Sensible defaults — most cards are 16:9
const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 450;

function normalizeDimension(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const ImageWithFallback = ({ src, alt, className, style, width, height, sizes, nullable = false, priority = false, ...props }) => {
    const [imgSrc, setImgSrc] = useState(src || (nullable ? null : PLACEHOLDER));

    if (!src && nullable) return null;

    const normalizedWidth = normalizeDimension(width);
    const normalizedHeight = normalizeDimension(height);

    let resolvedWidth = normalizedWidth || DEFAULT_WIDTH;
    let resolvedHeight = normalizedHeight || DEFAULT_HEIGHT;

    if (normalizedWidth && !normalizedHeight) {
        resolvedHeight = Math.round((normalizedWidth / 16) * 9);
    }

    if (!normalizedWidth && normalizedHeight) {
        resolvedWidth = Math.round((normalizedHeight / 9) * 16);
    }

    return (
        <Image
            {...props}
            src={imgSrc || PLACEHOLDER}
            alt={alt || 'Image'}
            className={className}
            style={{ width: '100%', height: 'auto', ...style }}
            width={resolvedWidth}
            height={resolvedHeight}
            sizes={sizes || '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'}
            priority={priority}
            loading={priority ? 'eager' : 'lazy'}
            onError={() => setImgSrc(PLACEHOLDER)}
        />
    );
};

export default ImageWithFallback;
