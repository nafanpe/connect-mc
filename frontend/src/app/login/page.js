'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { Pickaxe, ArrowLeft, Lock, UserPlus, Mail, Key, User, LogIn, Loader2 } from 'lucide-react';
import { authAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Footer from '@/components/Footer';

export default function AuthGateway() {
  const router = useRouter();
  const { showToast } = useToast();
  
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Create a wrapper function to handle the auth flow
      const executeAuth = async () => {
        if (isLogin) {
          return await authAPI.login(formData);
        } else {
          // If registering, create the account first...
          await authAPI.register(formData);
          // ...then automatically log them in with the same credentials
          return await authAPI.login({ 
            email: formData.email, 
            password: formData.password 
          });
        }
      };

      // Run the auth flow alongside the artificial delay
      const [res] = await Promise.all([
        executeAuth(),
        new Promise(resolve => setTimeout(resolve, 600))
      ]);

      // Save token to cookies (expires in 7 days)
      if (res.data.token) {
        Cookies.set('token', res.data.token, { expires: 7 });
      }

      showToast(isLogin ? "Login successful!" : "Account created successfully!", "success");
      
      // Redirect to home/dashboard
      router.push('/');
      
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Authentication failed. Please try again.';
      showToast(errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      
      {/* Top Utility Bar */}
      <div className="border-b border-[#2d3038] bg-[#0d0e12] px-6 py-3 flex justify-between items-center text-xs font-mono">
        <Link href="/" className="flex items-center gap-2 text-[#9ca3af] hover:text-[#f3f4f6] transition-colors uppercase tracking-wider">
          <ArrowLeft size={14} />
          Back to Server Directory
        </Link>
        <div className="flex items-center gap-2 text-[#9ca3af]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#3ca44a] inline-block animate-pulse shadow-[0_0_8px_#3ca44a]"></span>
          <span>Auth Gateway : Online</span>
        </div>
      </div>

      {/* Main Content Centered */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          
          {/* Header Area */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-6 h-6 rounded bg-[#3ca44a] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b] flex items-center justify-center">
                <Pickaxe size={16} strokeWidth={1.5} />
              </div>
              <span className="font-black text-xl tracking-widest uppercase text-[#f3f4f6] font-sans">
                Connect<span className="text-[#3ca44a]">MC</span>
              </span>
            </div>
            <p className="text-[10px] text-[#9ca3af] font-mono uppercase tracking-widest">
              Authentication Portal
            </p>
          </div>

          {/* Tier 1 Auth Card[cite: 18] */}
          <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded overflow-hidden">
            
            {/* Tab Switches[cite: 17] */}
            <div className="flex border-b border-[#2d3038]">
              <button
                onClick={() => setIsLogin(true)}
                className={`flex-1 flex items-center justify-center gap-2 py-4 text-xs font-black tracking-wider uppercase font-mono transition-colors ${
                  isLogin 
                  ? 'bg-[#1b1c20] text-[#3ca44a] border-b-2 border-[#3ca44a]' 
                  : 'bg-[#121316] text-[#9ca3af] hover:text-[#f3f4f6]'
                }`}
              >
                <Lock size={14} /> Log In
              </button>
              <button
                onClick={() => setIsLogin(false)}
                className={`flex-1 flex items-center justify-center gap-2 py-4 text-xs font-black tracking-wider uppercase font-mono transition-colors border-l border-[#2d3038] ${
                  !isLogin 
                  ? 'bg-[#1b1c20] text-[#3ca44a] border-b-2 border-[#3ca44a]' 
                  : 'bg-[#121316] text-[#9ca3af] hover:text-[#f3f4f6]'
                }`}
              >
                <UserPlus size={14} /> Create Account
              </button>
            </div>

            {/* Form Area */}
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              
              {!isLogin && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between">
                    <span>Display Name</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-3 flex items-center text-[#9ca3af]">
                      <User size={14} />
                    </span>
                    {/* Tier 2 Inset Input[cite: 18] */}
                    <input
                      type="text"
                      name="name"
                      required={!isLogin}
                      value={formData.name}
                      onChange={handleChange}
                      className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                      placeholder="Flames"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between">
                  <span>Email Address</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center text-[#9ca3af]">
                    <Mail size={14} />
                  </span>
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                    placeholder="flames@connectmc.in"
                  />
                </div>  
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between">
                  <span>Password</span>
                  {/* {isLogin && <a href="#" className="text-[#3ca44a] hover:underline">Forgot Password?</a>} */}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center text-[#9ca3af]">
                    <Key size={14} />
                  </span>
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2.5 pl-9 pr-3 text-sm text-[#f3f4f6] tracking-widest font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                    placeholder="••••••••••••"
                  />
                </div>
              </div>

              {/* Tactile Block Submit Button[cite: 18] */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-sm px-5 py-3.5 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <LogIn size={18} strokeWidth={2.5} />
                )}
                <span>
                  {loading 
                    ? 'Authenticating...' 
                    : isLogin ? 'Log In To Dashboard' : 'Complete Registration'}
                </span>
              </button>
            </form>

            {/* Bottom Toggle Footer */}
            <div className="bg-[#121316] border-t border-[#2d3038] p-4 text-center text-xs font-mono text-[#9ca3af]">
              {isLogin ? "Don't have a ConnectMC account yet? " : "Already have a ConnectMC account? "}
              <button 
                onClick={() => setIsLogin(!isLogin)} 
                className="text-[#3ca44a] font-bold hover:underline ml-1"
              >
                {isLogin ? "Create Account" : "Log In"}
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}