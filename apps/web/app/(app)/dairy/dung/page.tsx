export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The dung module lives at /dung; keep /dairy/dung working for links and bookmarks.
export default function Page() {
  redirect('/dung');
}
