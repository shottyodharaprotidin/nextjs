import { switchLocaleResponse } from '@/lib/switch-locale';

// /lang/en and /lang/bn: switch the site language and return to the same page.
export async function GET(request, { params }) {
  const { locale } = await params;
  return switchLocaleResponse(request, locale);
}
