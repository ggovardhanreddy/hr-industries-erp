export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The activities module lives at /activities; keep /dairy/activities working for links and bookmarks.
export default function Page() {
  redirect('/activities');
}
