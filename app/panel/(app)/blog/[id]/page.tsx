import { notFound, redirect } from 'next/navigation';
import { createAdminClient, getUserRole } from '@/lib/supabase-server';
import BlogEditor from './BlogEditor';

export default async function BlogEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { role } = await getUserRole();
  if (role !== 'admin') redirect('/panel');
  const { id } = await params;

  const db = createAdminClient();
  const { data: post } = await db.from('blog_posts').select('*').eq('id', id).maybeSingle();
  if (!post) notFound();

  return (
    <div className="p-4 md:p-8">
      <BlogEditor
        post={{
          id: String(post.id),
          slug: (post.slug as string | null) ?? null,
          status: String(post.status),
          draft_notes: (post.draft_notes as string | null) ?? '',
          title: (post.title as Record<string, string>) ?? {},
          excerpt: (post.excerpt as Record<string, string>) ?? {},
          blocks: (post.blocks as { type: string; text?: Record<string, string>; index?: number; caption?: Record<string, string> }[]) ?? [],
          media: (post.media as { key: string; type: string }[]) ?? [],
          instagram: (post.instagram as Record<string, unknown>) ?? {},
        }}
        publicBase={process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? ''}
      />
    </div>
  );
}
