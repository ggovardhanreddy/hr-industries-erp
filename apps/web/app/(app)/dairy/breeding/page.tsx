export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The breeding module lives at /breeding; keep /dairy/breeding working for links and bookmarks.
export default function Page() {
  redirect('/breeding');
}
