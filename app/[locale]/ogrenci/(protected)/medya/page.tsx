import { createAuthClient, createAdminClient } from '@/lib/supabase-server';
import MediaCard from './MediaCard';

async function getStudentMedia(email: string) {
  const db = createAdminClient();
  const { data: student } = await db
    .from('students')
    .select('id')
    .eq('email', email)
    .single();
  if (!student) return [];

  const { data } = await db
    .from('student_media')
    .select('id, type, preview_key, thumb_key, downloadable, created_at')
    .eq('student_id', student.id)
    .order('created_at', { ascending: false });

  return data ?? [];
}

export default async function OgrenciMedyaPage() {
  const auth = await createAuthClient();
  const {
    data: { user },
  } = await auth.auth.getUser();

  if (!user?.email) return null;

  const media = await getStudentMedia(user.email);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#07283b]">Medyam</h1>
        <p className="text-sm text-[#8497a1] mt-1">
          Ders sırasında çekilen fotoğraf ve videoların
        </p>
      </div>

      {media.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center text-[#8497a1] shadow-sm">
          <p className="text-lg mb-2">Henüz medya eklenmedi</p>
          <p className="text-sm">Ders sonrası fotoğraf ve videoların burada görünecek 🎬</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {media.map((m) => (
            <MediaCard key={m.id} media={m} />
          ))}
        </div>
      )}
    </div>
  );
}
