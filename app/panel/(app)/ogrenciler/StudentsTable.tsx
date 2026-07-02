'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { levelLabel, levelShort, levelColor } from '@/lib/level';

type Student = {
  id: string;
  name: string;
  contact: string | null;
  level: string | null;
  status: string;
  assignedInstructor: string | null;
};
type Instructor = { id: string; name: string };

const STATUS_LABEL: Record<string, string> = {
  prospect: 'Aday', active: 'Aktif', completed: 'Tamamladı',
};
const STATUS_COLOR: Record<string, string> = {
  prospect: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-800',
  completed: 'bg-blue-100 text-blue-800',
};

export default function StudentsTable({ students, instructors }: { students: Student[]; instructors: Instructor[] }) {
  const [q, setQ] = useState('');
  const [instr, setInstr] = useState('');   // '' = tümü, 'none' = atanmamış
  const [level, setLevel] = useState('');

  const nameById = useMemo(() => {
    const m = new Map<string, string>();
    instructors.forEach((i) => m.set(i.id, i.name));
    return m;
  }, [instructors]);

  const filtered = useMemo(() => {
    const query = q.trim().toLocaleLowerCase('tr');
    return students.filter((s) => {
      if (query) {
        const hay = `${s.name} ${s.contact ?? ''}`.toLocaleLowerCase('tr');
        if (!hay.includes(query)) return false;
      }
      if (instr === 'none' && s.assignedInstructor) return false;
      if (instr && instr !== 'none' && s.assignedInstructor !== instr) return false;
      if (level && s.level !== level) return false;
      return true;
    });
  }, [students, q, instr, level]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Öğrenci ara (ad / iletişim)…"
          className="flex-1 min-w-[200px] border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white"
        />
        <select value={instr} onChange={(e) => setInstr(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white">
          <option value="">Tüm hocalar</option>
          <option value="none">Atanmamış</option>
          {instructors.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
        <select value={level} onChange={(e) => setLevel(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white">
          <option value="">Tüm seviyeler</option>
          <option value="beginner">Başlangıç</option>
          <option value="intermediate">Orta</option>
          <option value="advanced">İleri</option>
        </select>
      </div>

      <div className="text-xs text-[#8497a1]">{filtered.length} / {students.length} kayıt</div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#eef1f4] text-[#8497a1] text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 text-left">Öğrenci</th>
              <th className="px-6 py-3 text-left">Hoca</th>
              <th className="px-6 py-3 text-left">Seviye</th>
              <th className="px-6 py-3 text-left">İletişim</th>
              <th className="px-6 py-3 text-left">Durum</th>
              <th className="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e9ee]">
            {filtered.map((s) => (
              <tr key={s.id} className="hover:bg-[#f5f7f9]">
                <td className="px-6 py-3 font-medium text-[#07283b]">
                  <span className="inline-flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${levelColor(s.level)}`}>
                      {levelShort(s.level)}
                    </span>
                    {s.name}
                  </span>
                </td>
                <td className="px-6 py-3 text-[#3a5563]">
                  {s.assignedInstructor ? (nameById.get(s.assignedInstructor) ?? '—') : <span className="text-[#8497a1]">Atanmamış</span>}
                </td>
                <td className="px-6 py-3 text-[#3a5563]">{levelLabel(s.level)}</td>
                <td className="px-6 py-3 text-[#3a5563]">{s.contact ?? '—'}</td>
                <td className="px-6 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLOR[s.status] ?? ''}`}>
                    {STATUS_LABEL[s.status] ?? s.status}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <Link href={`/panel/ogrenciler/${s.id}`} className="text-[#14b8cf] hover:underline text-xs font-medium">
                    Detay →
                  </Link>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-[#8497a1]">
                  {students.length === 0 ? 'Henüz öğrenci yok.' : 'Eşleşen öğrenci yok.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
