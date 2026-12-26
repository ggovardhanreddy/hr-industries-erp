export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The purchasing module lives at /purchasing; keep /dairy/purchasing working for links and bookmarks.
export default function Page() {
  redirect('/purchasing');
}
