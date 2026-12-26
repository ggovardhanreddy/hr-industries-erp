export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The health module lives at /health; keep /dairy/health working for links and bookmarks.
export default function Page() {
  redirect('/health');
}
