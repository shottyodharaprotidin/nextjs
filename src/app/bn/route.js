import { switchLocaleResponse } from '@/lib/switch-locale';

// Older language-switch address, still linked from cached pages: same as /lang/bn.
export async function GET(request) {
  return switchLocaleResponse(request, 'bn');
}
