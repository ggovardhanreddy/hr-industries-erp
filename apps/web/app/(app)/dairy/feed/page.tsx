export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The feed module lives at /feed; keep /dairy/feed working for links and bookmarks.
export default function Page() {
  redirect('/feed');
}
