'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { 
  Server, Globe, Hash, MessageSquare, AlignLeft, 
  CheckSquare, Square, Save, X, Activity, ShieldAlert 
} from 'lucide-react';
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

function ServerForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const { showToast } = useToast();

  const [loading, setLoading] = useState(!!editId);
  const [saving, setSaving] = useState(false);
  const [isJava, setIsJava] = useState(true);
  const [isBedrock, setIsBedrock] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    ip_address: '',
    port: '25565',
    discord_link: '',
    description: ''
  });

  useEffect(() => {
    const token = Cookies.get('token');
    if (!token) {
      router.push('/login');
      return;
    }

    if (editId) {
      loadServerData(editId);
    }
  }, [editId, router]);

  const loadServerData = async (id) => {
    try {
      // Fetch user's servers to find the one being edited
      const res = await serverAPI.getMe();
      const serverToEdit = res.data.server?.find(s => s.id === id);
      
      if (serverToEdit) {
        setFormData({
          name: serverToEdit.name || '',
          ip_address: serverToEdit.ip_address || '',
          port: serverToEdit.port?.toString() || '',
          discord_link: serverToEdit.discord_link || '',
          description: serverToEdit.description || ''
        });
        
        const edition = (serverToEdit.edition || 'java').toLowerCase();
        setIsJava(edition === 'java' || edition === 'crossplay');
        setIsBedrock(edition === 'bedrock' || edition === 'crossplay');
      } else {
        showToast("Server not found or unauthorized.", "error");
        router.push('/dashboard');
      }
    } catch (err) {
      showToast("Failed to load server data.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!isJava && !isBedrock) {
      showToast("Please select at least one Minecraft Edition.", "error");
      return;
    }

    setSaving(true);
    
    // Determine edition string[cite: 18, 21]
    let finalEdition = 'java';
    if (isJava && isBedrock) finalEdition = 'crossplay';
    else if (isBedrock) finalEdition = 'bedrock';

    const payload = {
      ...formData,
      port: formData.port ? parseInt(formData.port) : (isBedrock ? 19132 : 25565),
      edition: finalEdition
    };

    try {
      // Add artificial tactile delay
      const apiCall = editId 
        ? serverAPI.updateServer(editId, payload)
        : serverAPI.create(payload);

      await Promise.all([
        apiCall,
        new Promise(resolve => setTimeout(resolve, 600))
      ]);

      showToast(editId ? "Server updated successfully!" : "Server registered successfully!", "success");
      router.push('/dashboard');
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Failed to save server details.';
      showToast(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-[#9ca3af] font-mono text-sm py-32">
        <Activity className="animate-spin mb-4 text-[#3ca44a]" size={32} />
        Loading configuration...
      </div>
    );
  }

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
      
      {/* Left Column: Form[cite: 21] */}
      <div className="lg:col-span-8">
        
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 text-[10px] font-black font-mono text-[#3ca44a] uppercase tracking-widest mb-3">
            <Link href="/dashboard" className="hover:text-[#47c458]">Dashboard</Link>
            <span className="text-[#2d3038]">/</span>
            <span className="text-[#9ca3af]">{editId ? 'Edit Server' : 'Add New Server'}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-[#f3f4f6] tracking-tight uppercase flex items-center gap-3">
            <span className="w-3 h-8 bg-[#3ca44a] inline-block rounded-sm shadow-[0_0_12px_rgba(60,164,74,0.4)]"></span>
            {editId ? 'Update Server Config' : 'Register Your Minecraft Server'}
          </h1>
          <p className="text-[#9ca3af] text-sm mt-2 ml-6">
            Configure your server listing on ConnectMC. Enter your connection details, select your platform edition, and provide an overview.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Server Name[cite: 21] */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center">
              <span className="flex items-center gap-2">Server Name <span className="text-[#3ca44a] bg-[#3ca44a]/10 px-1.5 py-0.5 rounded">*REQUIRED</span></span>
              <span className="text-[#2d3038]">{formData.name.length}/48</span>
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                <Server size={14} />
              </span>
              <input
                type="text"
                name="name"
                required
                maxLength={48}
                value={formData.name}
                onChange={handleChange}
                className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] font-bold focus:outline-none focus:border-[#3ca44a] transition-colors"
                placeholder="Flame SMP"
              />
            </div>
          </div>

          {/* IP and Port Row[cite: 21] */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center">
                <span className="flex items-center gap-2">Domain or Server IP <span className="text-[#3ca44a] bg-[#3ca44a]/10 px-1.5 py-0.5 rounded">*REQUIRED</span></span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                  <Globe size={14} />
                </span>
                <input
                  type="text"
                  name="ip_address"
                  required
                  value={formData.ip_address}
                  onChange={handleChange}
                  className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                  placeholder="flamesmp.connectmc.in"
                />
              </div>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center">
                <span>Port</span>
                <span className="text-[#2d3038]">NUMERIC</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                  <Hash size={14} />
                </span>
                <input
                  type="number"
                  name="port"
                  value={formData.port}
                  onChange={handleChange}
                  className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] font-mono focus:outline-none focus:border-[#3ca44a] transition-colors"
                  placeholder="25565"
                />
              </div>
            </div>
          </div>

          {/* Minecraft Edition Selector[cite: 18, 21] */}
          <div className="space-y-2 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex items-center gap-2">
              Minecraft Edition & Protocol <span className="text-[#00a355] bg-[#f59e0b]/10 px-1.5 py-0.5 rounded">*REQUIRED</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Java Tactile Toggle[cite: 18] */}
              <div 
                onClick={() => setIsJava(!isJava)}
                className={`cursor-pointer border rounded p-4 flex items-start gap-3 transition-all ${
                  isJava 
                    ? 'bg-[#1e5c2b]/20 border-[#3ca44a] shadow-[inset_0_0_0_1px_#3ca44a]' 
                    : 'bg-[#1b1c20] border-[#2d3038] hover:border-[#9ca3af]'
                }`}
              >
                <div className={`mt-0.5 ${isJava ? 'text-[#3ca44a]' : 'text-[#2d3038]'}`}>
                  {isJava ? <CheckSquare size={18} /> : <Square size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-bold text-[#f3f4f6]">Java Edition</h4>
                    {/* <span className="bg-[#e53935]/10 text-[#e53935] text-[9px] font-mono font-black px-1.5 py-0.5 rounded uppercase">JAV</span> */}
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">PC, Mac, and Linux clients (Default)</p>
                </div>
              </div>

              {/* Bedrock Tactile Toggle[cite: 18] */}
              <div 
                onClick={() => setIsBedrock(!isBedrock)}
                className={`cursor-pointer border rounded p-4 flex items-start gap-3 transition-all ${
                  isBedrock 
                    ? 'bg-[#005455]/30 border-[#00d2d3] shadow-[inset_0_0_0_1px_#00d2d3]' 
                    : 'bg-[#1b1c20] border-[#2d3038] hover:border-[#9ca3af]'
                }`}
              >
                <div className={`mt-0.5 ${isBedrock ? 'text-[#00d2d3]' : 'text-[#2d3038]'}`}>
                  {isBedrock ? <CheckSquare size={18} /> : <Square size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-bold text-[#f3f4f6]">Bedrock Edition</h4>
                    {/* <span className="bg-[#00d2d3]/10 text-[#00d2d3] text-[9px] font-mono font-black px-1.5 py-0.5 rounded uppercase">BEDRO</span> */}
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">Mobile, Console, and Windows Bedrock</p>
                </div>
              </div>

            </div>
          </div>

          {/* Discord Link[cite: 21] */}
          <div className="space-y-1.5 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center">
              <span>Discord Invite Link <span className="text-[#2d3038] ml-1">(OPTIONAL)</span></span>
              {/* <span className="text-[#5865F2]">DISCORD.GG/*</span> */}
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                <MessageSquare size={14} />
              </span>
              <input
                type="url"
                name="discord_link"
                value={formData.discord_link}
                onChange={handleChange}
                className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] font-mono focus:outline-none focus:border-[#5865F2] transition-colors"
                placeholder="https://discord.gg/aetheriamc"
              />
            </div>
            {/* <p className="text-[10px] text-[#2d3038] font-mono mt-1">Used to display a dynamic Discord player badge alongside your server rank.</p> */}
          </div>

          {/* Description / MOTD[cite: 21] */}
          <div className="space-y-1.5 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center mb-1">
              <span>Server Description</span>
            </label>
            <div className="relative">
              <span className="absolute top-3 left-3 text-[#2d3038]">
                <AlignLeft size={14} />
              </span>
              <textarea
                name="description"
                rows={5}
                maxLength={1000}
                value={formData.description}
                onChange={handleChange}
                className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] focus:outline-none focus:border-[#3ca44a] transition-colors resize-y"
                placeholder="Step into a vast custom-built fantasy universe featuring custom items, active dungeons, zero pay-to-win mechanics..."
              ></textarea>
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-[#2d3038]">
              <span>Plain text description outlining your server features.</span>
              <span>{formData.description.length} / 1000 chars</span>
            </div>
          </div>

          {/* Action Buttons[cite: 18, 21] */}
          <div className="flex items-center justify-between border-t border-[#2d3038] pt-6 mt-6">
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="text-xs font-black uppercase font-mono text-[#9ca3af] hover:text-[#f3f4f6] flex items-center gap-2 transition-colors"
            >
              <X size={16} /> Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs px-8 py-3.5 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
            >
              {saving ? <Activity size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Processing...' : 'Submit Server'}
            </button>
          </div>

        </form>
      </div>

      {/* Right Column: Guidelines Sidebar[cite: 21] */}
      <aside className="lg:col-span-4 space-y-6 pt-4 lg:pt-14">
        
        {/* Guidelines Box */}
        {/* <div className="bg-[#1b1c20] border border-[#2d3038] shadow-[0_4px_0_0_#0c0d0e] rounded p-5">
          <h3 className="font-mono font-black uppercase text-xs tracking-wider text-[#f3f4f6] flex items-center gap-2 mb-4 pb-3 border-b border-[#2d3038]">
            <ShieldAlert size={16} className="text-[#f59e0b]" />
            Ranking Guidelines
          </h3>
          
          <div className="space-y-4">
            <div className="flex gap-3">
              <span className="bg-[#16171b] border border-[#2d3038] text-[#3ca44a] font-mono text-[10px] font-black px-1.5 py-0.5 rounded h-fit">01</span>
              <div>
                <h4 className="text-xs font-bold text-[#f3f4f6] mb-1">24-Hour Vote Reset</h4>
                <p className="text-[11px] text-[#9ca3af] leading-relaxed">Players may submit one modifier balloting ping every 24 hours per unique IPv4/IPv6 subnet. Fraudulent proxy casting triggers listing suspension.</p>
              </div>
            </div>

            <div className="flex gap-3">
              <span className="bg-[#16171b] border border-[#2d3038] text-[#3ca44a] font-mono text-[10px] font-black px-1.5 py-0.5 rounded h-fit">02</span>
              <div>
                <h4 className="text-xs font-bold text-[#f3f4f6] mb-1">Rate Limiting Enforced</h4>
                <p className="text-[11px] text-[#9ca3af] leading-relaxed">Listing edits are rate-limited. Periodic pings run automatically on 5-minute cron intervals.</p>
              </div>
            </div>

            <div className="flex gap-3">
              <span className="bg-[#16171b] border border-[#2d3038] text-[#3ca44a] font-mono text-[10px] font-black px-1.5 py-0.5 rounded h-fit">03</span>
              <div>
                <h4 className="text-xs font-bold text-[#f3f4f6] mb-1">85%+ Uptime SLA</h4>
                <p className="text-[11px] text-[#9ca3af] leading-relaxed">Servers dropping below 85.0% monthly availability are automatically de-ranked into the unverified backlog until restored.</p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-[#2d3038] flex items-center gap-2 text-[10px] text-[#3ca44a] font-mono font-bold uppercase tracking-widest">
            <CheckSquare size={12} />
            GDPR & Mojang EULA Compliant
          </div>
        </div> */}

      </aside>
    </main>
  );
}

export default function AddServerPage() {
  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      <Navbar />
      {/* Suspense wrapper is required by Next.js when using useSearchParams in Client Components */}
      <Suspense fallback={
        <div className="flex-1 flex items-center justify-center text-[#9ca3af] font-mono">
           Initializing registry portal...
        </div>
      }>
        <ServerForm />
      </Suspense>
      <Footer />
    </div>
  );
}