'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type NavItem = { href: string; label: string; exact?: boolean };

export const NAV: NavItem[] = [
  { href: '/panel', label: 'Dashboard', exact: true },
  { href: '/panel/takvim', label: 'Takvim' },
  { href: '/panel/on-kayitlar', label: 'Site Talepleri' },
  { href: '/panel/sohbetler', label: 'Sohbetler' },
  { href: '/panel/ogrenciler', label: 'Öğrenciler' },
  { href: '/panel/hocalar', label: 'Hocalar' },
  { href: '/panel/odemeler', label: 'Hizmetler' },
  { href: '/panel/hakedis', label: 'Hakediş' },
  { href: '/panel/medya', label: 'Medya' },
  { href: '/panel/galeri', label: 'Galeri' },
  { href: '/panel/blog', label: 'Blog' },
  { href: '/panel/ayarlar', label: 'Ayarlar' },
];

// Öğrenci portalı menüsü (aynı sidebar görünümü)
export const STUDENT_NAV: NavItem[] = [
  { href: '/ogrenci', label: 'Derslerim', exact: true },
  { href: '/ogrenci/takvim', label: 'Takvim' },
  { href: '/ogrenci/hizmetlerim', label: 'Hizmetlerim' },
  { href: '/ogrenci/medya', label: 'Medyam' },
];

// Hoca için sınırlı menü (admin gibi sidebar, ama az öğe)
export const INSTRUCTOR_NAV: NavItem[] = [
  { href: '/panel', label: 'Bugün', exact: true },
  { href: '/panel/takvim', label: 'Takvim' },
  { href: '/panel/ogrenciler', label: 'Öğrenciler' },
  { href: '/panel/hakedis', label: 'Hakedişim' },
  { href: '/panel/ayarlar', label: 'Hesap' },
];

export default function AdminNav({
  pendingCount,
  onNavigate,
  items = NAV,
}: {
  pendingCount: number;
  onNavigate?: () => void;
  items?: NavItem[];
}) {
  const pathname = usePathname();

  return (
    <nav className="px-3 py-4 space-y-0.5 text-sm">
      {items.map(({ href, label, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
              active
                ? 'bg-[#14b8cf]/15 text-white'
                : 'text-[#9fc0cf] hover:bg-white/8 hover:text-white'
            }`}
          >
            {label}
            {href === '/panel/on-kayitlar' && pendingCount > 0 && (
              <span className="ml-auto bg-[#14b8cf] text-[#062131] text-xs font-bold px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
