"use client";
import NextLink from 'next/link';
import { forwardRef } from 'react';
import { useLanguage } from '@/lib/LanguageContext';
import { localizeHref } from '@/lib/locale-path';

/**
 * next/link that keeps the reader in their language: in the English edition
 * "/politics" becomes "/en/politics". Pass `locale` to link to a specific edition.
 */
const LocaleLink = forwardRef(function LocaleLink({ href, locale, ...props }, ref) {
  const language = useLanguage();
  const target = locale || language?.locale || 'bn';
  return <NextLink ref={ref} href={localizeHref(href, target)} {...props} />;
});

export default LocaleLink;
