import { redirect } from 'next/navigation';

// Root → let middleware decide: authenticated → /dashboard, else → /auth/login
export default function RootPage() {
  redirect('/dashboard');
}
