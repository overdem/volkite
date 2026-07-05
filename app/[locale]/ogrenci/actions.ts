'use server';

import { redirect } from 'next/navigation';
import { createAuthClient } from '@/lib/supabase-server';

// Öğrenci çıkışı — oturumu kapatır ve öğrenci giriş sayfasına döner
// (panel logout'u /panel/login'e yönlendirdiği için ayrı tutuldu).
export async function logoutStudent() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect('/ogrenci/login');
}
