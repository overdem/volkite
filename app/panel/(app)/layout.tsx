import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import AdminShell from '../AdminShell';
import { INSTRUCTOR_NAV } from '../AdminNav';

export const metadata: Metadata = { title: 'Volkite Panel', robots: 'noindex' };

async function getPendingCount() {
  try {
    const db = createAdminClient();
    const { count } = await db
      .from('bookings')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'provisional');
    return count ?? 0;
  } catch {
    return 0;
  }
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { userId, email, role, active } = await getUserRole();

  if (!userId) redirect('/panel/login');
  if (!active || !role) redirect('/panel/login');
  if (role === 'student') redirect('/ogrenci');
  // role: 'admin' | 'instructor'

  if (role === 'instructor') {
    return (
      <AdminShell email={email} pendingCount={0} title="Hoca Paneli" navItems={INSTRUCTOR_NAV}>
        {children}
      </AdminShell>
    );
  }

  // role === 'admin'
  const pendingCount = await getPendingCount();
  return (
    <AdminShell email={email} pendingCount={pendingCount}>
      {children}
    </AdminShell>
  );
}
