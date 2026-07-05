'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addInstructorPayout, deleteInstructorPayout } from '../../actions';

type Instructor = { id: string; name: string };

export function AddPayoutForm({ instructors, fixedInstructorId }: { instructors: Instructor[]; fixedInstructorId?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [instructorId, setInstructorId] = useState(fixedInstructorId ?? '');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  function submit() {
    setError('');
    const amt = Number(amount);
    if (!instructorId) return setError('Hoca seç');
    if (!(amt > 0)) return setError('Geçerli tutar gir');
    startTransition(async () => {
      const res = await addInstructorPayout({ instructorId, amountEur: amt, note: note.trim() || null, paidAt: date || null });
      if (res?.error) return setError(res.error);
      setAmount(''); setDate(''); setNote('');
      router.refresh();
    });
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
      <h3 className="font-semibold text-[#07283b] text-sm">Hakediş Ödemesi Ekle</h3>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        {!fixedInstructorId && (
          <select value={instructorId} onChange={(e) => setInstructorId(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm bg-white">
            <option value="">Hoca seç…</option>
            {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        )}
        <input type="number" step="0.01" placeholder="Tutar €" value={amount} onChange={(e) => setAmount(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
        <input type="text" placeholder="Not (opsiyonel)" value={note} onChange={(e) => setNote(e.target.value)} className="border border-[#e4e9ee] rounded-lg px-3 py-2 text-sm" />
      </div>
      <div className="flex items-center justify-between">
        {error ? <span className="text-xs text-red-600">{error}</span> : <span />}
        <button type="button" onClick={submit} disabled={pending} className="bg-[#14b8cf] text-[#062131] font-bold px-5 py-2 rounded-lg text-sm disabled:opacity-60">
          {pending ? '…' : 'Ödeme Kaydet'}
        </button>
      </div>
    </div>
  );
}

export function DeletePayoutButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function del() {
    if (!confirm('Bu hakediş ödemesi silinsin mi?')) return;
    startTransition(async () => {
      await deleteInstructorPayout(id);
      router.refresh();
    });
  }
  return (
    <button type="button" onClick={del} disabled={pending} className="text-xs text-red-600 hover:text-red-800">Sil</button>
  );
}
