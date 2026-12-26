export const runtime = 'edge';

import { redirect } from 'next/navigation';

export default function Page() {
  redirect('/dairy/milk');
}
