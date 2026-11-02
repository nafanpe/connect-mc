'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, ShieldCheck, LogIn, Home, RefreshCw } from 'lucide-react';
import { adminAPI } from '@/services/adminService';
import { Badge, Button, Panel, Spinner } from './components';
import AdminGate from './AdminGate';
import AdminShell from './AdminShell';

function AccessScreen({ title, description, code, onRetry, retrying }) {
  const needsLogin = code === 'login_required' || code === 'unauthenticated' || code === 'admin_oauth_only';

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] font-original flex items-center justify-center p-5 selection:bg-[#3ca44a] selection:text-[#00320b]">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded bg-[#1b1c20] border border-[#2d3038] flex items-center justify-center text-[#f59e0b] mb-3">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#f3f4f6]">{title}</h1>
          <p className="text-xs text-[#9ca3af] mt-2 leading-relaxed">{description}</p>
        </div>

        <Panel className="p-5">
          <div className="flex flex-wrap gap-2 justify-center">
            {needsLogin ? (
              <Button onClick={() => { window.location.href = '/login'; }}>
                <LogIn size={14} /> Sign in with Google or Discord
              </Button>
            ) : (
              <Button variant="secondary" onClick={onRetry} disabled={retrying}>
                {retrying ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                {retrying ? 'Checking…' : 'Try again'}
              </Button>
            )}
            <Link href="/">
              <Button variant="secondary">
                <Home size={14} /> Public site
              </Button>
            </Link>
          </div>

          <p className="text-[10px] text-[#6b7280] text-center mt-4 leading-relaxed">
            The admin console is limited to the site owner&apos;s verified Google or Discord account,
            protected by a short-lived admin session and an authenticator app.
          </p>
        </Panel>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [adminToken, setAdminToken] = useState(null);
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState('');

  const loadMe = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await adminAPI.me();
      setMe(data);
    } catch (err) {
      setError(err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const handleUnlock = useCallback((data) => {
    setAdminToken(data.token);
    setSession(data.session);
    setNotice('');
    setMe((previous) => previous ? {
      ...previous,
      two_factor_enabled: true,
      recovery_codes_remaining: data.recovery_codes_remaining ?? previous.recovery_codes_remaining,
    } : previous);
  }, []);

  const handleSessionUpdate = useCallback((data) => {
    setAdminToken(data.token);
    setSession(data.session);
    setMe((previous) => previous ? {
      ...previous,
      two_factor_enabled: true,
      recovery_codes_remaining: data.recovery_codes_remaining ?? previous.recovery_codes_remaining,
    } : previous);
  }, []);

  const handleLock = useCallback((message) => {
    setAdminToken(null);
    setSession(null);
    setNotice(message || '');
    loadMe({ silent: true });
  }, [loadMe]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121316] flex items-center justify-center">
        <Spinner label="Checking admin access…" />
      </div>
    );
  }

  if (error || !me) {
    const code = error?.code || (error?.status === 401 ? 'login_required' : 'unknown');
    const descriptions = {
      login_required: 'Sign in with the owner\'s verified Google or Discord account to continue.',
      admin_required: 'This account is signed in but does not have the admin role.',
      admin_oauth_only: 'Admin accounts must sign in with Google or Discord. Password sign-in is disabled for admins.',
      admin_email_unverified: 'The account email must be verified before admin access is allowed.',
      network_error: 'The admin API could not be reached. Check the backend and try again.',
    };

    return (
      <AccessScreen
        title={code === 'login_required' ? 'Sign in to continue' : 'Admin access denied'}
        description={descriptions[code] || error?.message || 'Admin access could not be verified.'}
        code={code}
        onRetry={() => loadMe()}
        retrying={loading}
      />
    );
  }

  if (!adminToken || !session) {
    return (
      <AdminGate
        me={me}
        onUnlock={handleUnlock}
        onRefresh={() => loadMe({ silent: true })}
        notice={notice}
      />
    );
  }

  return (
    <AdminShell
      me={me}
      session={session}
      adminToken={adminToken}
      onSessionUpdate={handleSessionUpdate}
      onLock={handleLock}
    />
  );
}
