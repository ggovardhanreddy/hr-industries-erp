export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The medicines module lives at /medicines; keep /dairy/medicines working for links and bookmarks.
export default function Page() {
  redirect('/medicines');
}
