'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { Pickaxe, ArrowLeft, Lock, Mail, Key, LogIn, Loader2 } from 'lucide-react';
import { authAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Footer from '@/components/Footer';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'https://connectmc.onrender.com';

// Google "G" SVG icon
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}

// Discord logo mark (masked so it inherits the button text colour)
function DiscordIcon() {
  return (
    <span
      aria-hidden="true"
      className="w-[18px] h-[18px] bg-current shrink-0"
      style={{
        WebkitMaskImage: "url('/discord-logo.svg')",
        WebkitMaskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskImage: "url('/discord-logo.svg')",
        maskSize: 'contain',
        maskRepeat: 'no-repeat',
        maskPosition: 'center',
      }}
    />
  );
}

function AuthGatewayInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({ email: '', password: '' });

  // Handle URL params from Google OAuth redirect
  useEffect(() => {
    const token = searchParams.get('token');
    const name = searchParams.get('name');
    const provider = searchParams.get('provider');
    const error = searchParams.get('error');

    if (token) {
      Cookies.set('token', token, { expires: 7 });
      if (name) Cookies.set('username', decodeURIComponent(name), { expires: 7 });
      showToast(`Logged in with ${provider === 'discord' ? 'Discord' : 'Google'}!`, 'success');
      router.replace('/');
    } else if (error === 'google_failed') {
      showToast('Google sign-in failed. Please try again.', 'error');
    } else if (error === 'google_cancelled') {
      showToast('Google sign-in was cancelled.', 'error');
    } else if (error === 'discord_failed') {
      showToast('Discord sign-in failed. Please try again.', 'error');
    } else if (error === 'discord_cancelled') {
      showToast('Discord sign-in was cancelled.', 'error');
    } else if (error === 'discord_no_email') {
      showToast('Your Discord account has no verified email. Verify it on Discord and try again.', 'error');
    } else if (error === 'discord_unverified') {
      showToast('Your Discord email is not verified. Verify it on Discord and try again.', 'error');
    } else if (error === 'account_suspended') {
      showToast('This account is suspended. Contact the site owner.', 'error');
    } else if (error === 'admin_oauth_only') {
      showToast('Admin accounts must sign in with Google or Discord.', 'error');
    }
  }, [searchParams]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const [res] = await Promise.all([
        authAPI.login(formData),
        new Promise(resolve => setTimeout(resolve, 600))
      ]);
      if (res.data.token) {
        Cookies.set('token', res.data.token, { expires: 7 });
        if (res.data.user?.name) Cookies.set('username', res.data.user.name, { expires: 7 });
      }
      showToast('Login successful!', 'success');
      router.push('/');
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Login failed. Please try again.';
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${BACKEND_URL}/api/auth/google`;
  };

  const handleDiscordLogin = () => {
    window.location.href = `${BACKEND_URL}/api/auth/discord`;
  };

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      <div className="border-b border-[#2d3038] bg-[#0d0e12] px-6 py-3 flex justify-between items-center text-xs font-mono">
        <Link href="/" className="flex items-center gap-2 text-[#9ca3af] hover:text-[#f3f4f6] transition-colors uppercase tracking-wider">
          <ArrowLeft size={14} /> Back to Server Directory
        </Link>
        {/* <div className="flex items-center gap-2 text-[#9ca3af]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#3ca44a] inline-block animate-pulse shadow-[0_0_8px_#3ca44a]"></span>
          <span>Auth Gateway : Online</span>
        </div> */}
      </div>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-6 h-6 rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b] flex items-center justify-center">
                <Pickaxe size={16} strokeWidth={1.5} />
              </div>
              <span className="font-black text-xl tracking-widest uppercase text-[#f3f4f6] font-sans">
                Connect<span className="text-[#3ca44a]">MC</span>
              </span>
            </div>
            <p className="text-[10px] text-[#9ca3af] font-mono uppercase tracking-widest">Authentication Portal</p>
          </div>

          <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded overflow-hidden">

            {/* Header tab — Login only, no register */}
            <div className="flex border-b border-[#2d3038]">
              <div className="flex-1 flex items-center justify-center gap-2 py-4 text-xs font-black tracking-wider uppercase font-mono text-[#3ca44a] border-b-2 border-[#3ca44a] bg-[#1b1c20]">
                <Lock size={14} /> Log In/Register
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Discord OAuth button */}
              <button
                onClick={handleDiscordLogin}
                type="button"
                className="mc-btn mc-btn--discord w-full flex items-center justify-center gap-3 text-white font-bold text-sm py-3 rounded transition-all font-sans"
              >
                <DiscordIcon />
                Continue with Discord
              </button>

              {/* Google OAuth button */}
              <button
                onClick={handleGoogleLogin}
                type="button"
                className="mc-btn mc-btn--light w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-800 font-bold text-sm py-3 rounded border border-gray-200 transition-all shadow-[0_2px_0_0_#d1d5db] active:translate-y-[2px] active:shadow-none font-sans"
              >
                <GoogleIcon />
                Continue with Google
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#2d3038]" />
                <span className="text-[10px] text-[#9ca3af] font-mono uppercase tracking-widest">or use email</span>
                <div className="flex-1 h-px bg-[#2d3038]" />
              </div>

              {/* Email/password login form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">Email Address</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-3 flex items-center text-[#9ca3af]"><Mail size={14} /></span>
                    <input type="email" name="email" required value={formData.email} onChange={handleChange}
                      className="mc-verbatim w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] focus:outline-none focus:border-[#3ca44a] transition-colors"
                      placeholder="flames@gmail.com" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">Password</label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-3 flex items-center text-[#9ca3af]"><Key size={14} /></span>
                    <input type="password" name="password" required value={formData.password} onChange={handleChange}
                      className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] tracking-widest font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                      placeholder="••••••••••••" />
                  </div>
                </div>

                <button type="submit" disabled={loading}
                  className="mc-btn w-full mt-1 bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-sm px-5 py-3.5 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
                >
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <LogIn size={18} strokeWidth={2.5} />}
                  <span>{loading ? 'Authenticating...' : 'Log In To Dashboard'}</span>
                </button>
              </form>
            </div>

            {/* Footer note — OAuth for new users */}
            <div className="bg-[#121316] border-t border-[#2d3038] p-4 text-center text-xs font-body text-[#9ca3af]">
              New to ConnectMC? Continue with Discord or Google above — no password needed.
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function AuthGateway() {
  return (
    <Suspense>
      <AuthGatewayInner />
    </Suspense>
  );
}
