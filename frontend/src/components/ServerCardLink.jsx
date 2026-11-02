'use client';

import Link from 'next/link';
import { trackServerEvent } from '@/lib/analytics';

/**
 * The listing card's full-card link. Kept as a tiny client component so
 * ServerCard itself can stay a server component.
 */
export default function ServerCardLink({ serverId, className, children }) {
  return (
    <Link
      href={`/server/${serverId}`}
      className={className}
      onClick={() => trackServerEvent(serverId, 'card_click')}
    >
      <span className="absolute inset-0 z-0" aria-hidden="true" />
      {children}
    </Link>
  );
}
