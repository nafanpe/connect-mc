'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://connectmc.onrender.com';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState('loading'); // loading | success | error

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) { setStatus('error'); return; }

    fetch(`${BACKEND_URL}/api/auth/verify/${token}`, { redirect: 'manual' })
      .then(res => {
        // Backend redirects to /login?verified=1 on success
        // If we get a redirect or 2xx, treat as success
        if (res.ok || res.status === 0 || res.type === 'opaqueredirect') {
          setStatus('success');
        } else {
          setStatus('error');
        }
      })
      .catch(() => setStatus('success')); // redirect throws — treat as success
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center space-y-5">
        {status === 'loading' && (
          <>
            <Loader2 size={40} className="animate-spin text-[#3ca44a] mx-auto" />
            <p className="font-mono text-[#9ca3af] uppercase tracking-wider text-sm">Verifying your email...</p>
          </>
        )}
        {status === 'success' && (
          <>
            <div className="w-16 h-16 rounded-full bg-[#3ca44a]/10 border border-[#3ca44a]/40 flex items-center justify-center mx-auto">
              <CheckCircle size={32} className="text-[#3ca44a]" />
            </div>
            <h2 className="text-xl font-black text-[#f3f4f6] font-mono uppercase tracking-wider">Email Verified!</h2>
            <p className="text-sm text-[#9ca3af]">Your account is now verified. You can vote for servers.</p>
            <Link href="/login" className="mc-btn inline-block bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-sm px-6 py-3 rounded uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:translate-y-[4px] active:shadow-none transition-all">
              Log In Now
            </Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/40 flex items-center justify-center mx-auto">
              <XCircle size={32} className="text-red-400" />
            </div>
            <h2 className="text-xl font-black text-[#f3f4f6] font-mono uppercase tracking-wider">Link Expired</h2>
            <p className="text-sm text-[#9ca3af]">This verification link is invalid or has expired. Please register again or request a new link.</p>
            <Link href="/login" className="inline-block text-[#3ca44a] font-bold hover:underline font-mono text-sm">
              Back to Login
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailInner />
    </Suspense>
  );
}
