'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createBlogPost } from '../../actions';

export default function NewPostButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function create() {
    startTransition(async () => {
      const res = await createBlogPost();
      if (res?.id) router.push(`/panel/blog/${res.id}`);
    });
  }

  return (
    <button
      type="button"
      onClick={create}
      disabled={pending}
      className="bg-[#14b8cf] text-[#062131] font-bold text-sm px-4 py-2 rounded-lg hover:bg-[#0fa3b8] disabled:opacity-60 whitespace-nowrap"
    >
      {pending ? '…' : '+ Yeni Yazı'}
    </button>
  );
}
