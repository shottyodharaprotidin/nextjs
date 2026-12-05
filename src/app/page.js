import { cookies } from "next/headers";
import HomePageClient from "./HomePageClient";
import { getHomeInitialData } from "@/lib/home-initial-data";

function normalizeLocale(value) {
  return value === "en" ? "en" : "bn";
}

// / is the Bangla home page and /en the English one (see src/proxy.js): tell
// search engines which address is which language.
export async function generateMetadata() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get("NEXT_LOCALE")?.value);
  const path = locale === "en" ? "/en" : "/";
  return {
    alternates: {
      canonical: path,
      languages: { "bn-BD": "/", en: "/en", "x-default": "/" },
    },
  };
}

export default async function Page() {
  const cookieStore = await cookies();
  const localeFromCookie = cookieStore.get("NEXT_LOCALE")?.value;
  const locale = normalizeLocale(localeFromCookie);
  const initialData = await getHomeInitialData(locale);
  return <HomePageClient initialData={initialData} />;
}
