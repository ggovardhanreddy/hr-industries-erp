export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The cleaning module lives at /cleaning; keep /dairy/cleaning working for links and bookmarks.
export default function Page() {
  redirect('/cleaning');
}
