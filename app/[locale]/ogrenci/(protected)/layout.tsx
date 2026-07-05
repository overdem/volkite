import { redirect } from 'next/navigation';
import { createAuthClient } from '@/lib/supabase-server';
import AdminShell from '@/app/panel/AdminShell';
import { STUDENT_NAV } from '@/app/panel/AdminNav';
import { logoutStudent } from '../actions';

export default async function OgrenciLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createAuthClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/ogrenci/login');

  return (
    <AdminShell
      email={user.email ?? null}
      pendingCount={0}
      title="Öğrenci Portalı"
      navItems={STUDENT_NAV}
      logoutAction={logoutStudent}
    >
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-6 md:py-8">{children}</div>
    </AdminShell>
  );
}
