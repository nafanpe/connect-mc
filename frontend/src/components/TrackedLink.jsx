'use client';

import { trackServerEvent } from '@/lib/analytics';

/** Outbound link (website / Discord / YouTube) that records a click. */
export default function TrackedLink({ serverId, event, children, ...props }) {
  return (
    <a {...props} onClick={() => trackServerEvent(serverId, event)}>
      {children}
    </a>
  );
}
