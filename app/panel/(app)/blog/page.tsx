import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import NewPostButton from './NewPostButton';

export default async function PanelBlogPage() {
  const { role } = await getUserRole();
  if (role !== 'admin') redirect('/panel');

  const db = createAdminClient();
  const { data: posts } = await db
    .from('blog_posts')
    .select('id, slug, status, title, created_at, published_at')
    .order('created_at', { ascending: false });

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#14b8cf] font-bold">Blog</p>
          <h1 className="text-2xl font-bold text-[#07283b]">Blog Yazıları</h1>
        </div>
        <NewPostButton />
      </div>

      <div className="bg-white rounded-2xl shadow-sm divide-y divide-[#e4e9ee]">
        {(posts ?? []).map((p) => {
          const title = (p.title as { tr?: string } | null)?.tr || '(başlıksız taslak)';
          return (
            <Link key={String(p.id)} href={`/panel/blog/${String(p.id)}`} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-[#f5f7f9]">
              <div className="min-w-0">
                <div className="font-medium text-[#07283b] truncate">{title}</div>
                <div className="text-xs text-[#8497a1]">{new Date(p.created_at as string).toLocaleDateString('tr-TR')}</div>
              </div>
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${p.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                {p.status === 'published' ? 'Yayında' : 'Taslak'}
              </span>
            </Link>
          );
        })}
        {(!posts || posts.length === 0) && (
          <div className="px-5 py-10 text-center text-[#8497a1] text-sm">Henüz yazı yok. &quot;Yeni Yazı&quot; ile başla.</div>
        )}
      </div>
    </div>
  );
}
