export const runtime = 'edge';

import { redirect } from 'next/navigation';

// The expenses module lives at /finance; keep /dairy/expenses working for links and bookmarks.
export default function Page() {
  redirect('/finance');
}
