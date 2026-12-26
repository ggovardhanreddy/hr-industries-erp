export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The facilities module lives at /facilities; keep /dairy/facilities working for links and bookmarks.
export default function Page() {
  redirect('/facilities');
}
