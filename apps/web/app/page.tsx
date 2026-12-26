import { redirect } from 'next/navigation';

export const runtime = 'edge';

// The site always opens on About. Visitors browse freely; the administrator login only appears when they try to change data.
export default function Root() {
  redirect('/about');
}
