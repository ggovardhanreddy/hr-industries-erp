export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The water module lives at /facilities; keep /dairy/water working for links and bookmarks.
export default function Page() {
  redirect('/facilities');
}
