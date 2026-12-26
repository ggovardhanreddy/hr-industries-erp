export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The income module lives at /finance; keep /dairy/income working for links and bookmarks.
export default function Page() {
  redirect('/finance');
}
