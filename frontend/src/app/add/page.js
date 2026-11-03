'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { 
  Server, Globe, Hash, MessageSquare, AlignLeft, 
  CheckSquare, Square, Save, X, Activity, 
  Link as LinkIcon, ShieldCheck, Unlock, EyeOff
} from 'lucide-react';
import { Youtube } from "@mynaui/icons-react";
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ImageUploadField from '@/components/ImageUploadField';

const GAMEMODES = [
  "Survival", "Creative", "Anarchy", "Lifesteal", "Bedwars", 
  "Parkour", "Economy", "Hardcore", "Adventure", "Vanilla", 
  "Skyblock", "Hunger Games", "Survival Games", "Mini Games", 
  "Prison", "Pixelmon", "Cobblemon", "PvP", "Skywars", 
  "Oneblock", "Modded Survival"
];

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
    website_link: '',
    youtube_link: '',
    description: '',
    cracked: false,
    whitelist: false,
    hide_ip: false,
    gamemodes: [],
    logo_url: '',
    logo_public_id: '',
    banner_url: '',
    banner_public_id: ''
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
      const res = await serverAPI.getMe();
      const serverToEdit = res.data.server?.find(s => s.id === id);
      
      if (serverToEdit) {
        setFormData({
          name: serverToEdit.name || '',
          ip_address: serverToEdit.ip_address || '',
          port: serverToEdit.port?.toString() || '',
          discord_link: serverToEdit.discord_link || '',
          website_link: serverToEdit.website_link || '',
          youtube_link: serverToEdit.youtube_link || '',
          description: serverToEdit.description || '',
          cracked: serverToEdit.cracked || false,
          whitelist: serverToEdit.whitelist || false,
          hide_ip: serverToEdit.hide_ip || false,
          gamemodes: serverToEdit.gamemodes || [],
          logo_url: serverToEdit.logo_url || '',
          logo_public_id: serverToEdit.logo_public_id || '',
          banner_url: serverToEdit.banner_url || '',
          banner_public_id: serverToEdit.banner_public_id || ''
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
    const { name, value, type, checked } = e.target;
    setFormData({ 
      ...formData, 
      [name]: type === 'checkbox' ? checked : value 
    });
  };

  const toggleGamemode = (mode) => {
    setFormData(prev => {
      const isSelected = prev.gamemodes.includes(mode);
      if (isSelected) {
        return { ...prev, gamemodes: prev.gamemodes.filter(m => m !== mode) };
      } else {
        return { ...prev, gamemodes: [...prev.gamemodes, mode] };
      }
    });
  };

  const handleAssetChange = (field) => (asset) => {
    setFormData(prev => ({
      ...prev,
      [`${field}_url`]: asset?.url || '',
      [`${field}_public_id`]: asset?.publicId || '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!isJava && !isBedrock) {
      showToast("Please select at least one Minecraft Edition.", "error");
      return;
    }

    setSaving(true);
    
    let finalEdition = 'java';
    if (isJava && isBedrock) finalEdition = 'crossplay';
    else if (isBedrock) finalEdition = 'bedrock';

    const payload = {
      ...formData,
      port: formData.port ? parseInt(formData.port) : (isBedrock ? 19132 : 25565),
      edition: finalEdition
    };

    try {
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
      <div className="lg:col-span-8">
        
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
                  className="mc-verbatim w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] focus:outline-none focus:border-[#3ca44a] transition-colors"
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

          <div className="space-y-2 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex items-center gap-2">
              Minecraft Edition & Protocol <span className="text-[#00a355] bg-[#f59e0b]/10 px-1.5 py-0.5 rounded">*REQUIRED</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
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
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">PC, Mac, and Linux clients</p>
                </div>
              </div>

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
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">Mobile, Console, and Windows</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
              Server Access Limitations
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div 
                onClick={() => setFormData(prev => ({ ...prev, cracked: !prev.cracked }))}
                className={`cursor-pointer border rounded p-4 flex items-start gap-3 transition-all ${
                  formData.cracked 
                    ? 'bg-[#1e5c2b]/20 border-[#3ca44a] shadow-[inset_0_0_0_1px_#3ca44a]' 
                    : 'bg-[#1b1c20] border-[#2d3038] hover:border-[#9ca3af]'
                }`}
              >
                <div className={`mt-0.5 ${formData.cracked ? 'text-[#3ca44a]' : 'text-[#2d3038]'}`}>
                  {formData.cracked ? <CheckSquare size={18} /> : <Square size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Unlock size={14} className={formData.cracked ? 'text-[#3ca44a]' : 'text-[#9ca3af]'} />
                    <h4 className="font-bold text-[#f3f4f6]">Cracked (Offline Mode)</h4>
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">Allows non-premium accounts to join.</p>
                </div>
              </div>

              <div 
                onClick={() => setFormData(prev => ({ 
                  ...prev, 
                  whitelist: !prev.whitelist,
                  hide_ip: !prev.whitelist ? prev.hide_ip : false 
                }))}
                className={`cursor-pointer border rounded p-4 flex items-start gap-3 transition-all ${
                  formData.whitelist 
                    ? 'bg-[#93000a]/20 border-[#e53935] shadow-[inset_0_0_0_1px_#e53935]' 
                    : 'bg-[#1b1c20] border-[#2d3038] hover:border-[#9ca3af]'
                }`}
              >
                <div className={`mt-0.5 ${formData.whitelist ? 'text-[#e53935]' : 'text-[#2d3038]'}`}>
                  {formData.whitelist ? <CheckSquare size={18} /> : <Square size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <ShieldCheck size={14} className={formData.whitelist ? 'text-[#e53935]' : 'text-[#9ca3af]'} />
                    <h4 className="font-bold text-[#f3f4f6]">Whitelist Enabled</h4>
                  </div>
                  <p className="text-[11px] text-[#9ca3af]">Players must apply to join the server.</p>
                </div>
              </div>

              {/* Conditional Hide IP Block */}
              {formData.whitelist && (
                <div 
                  onClick={() => setFormData(prev => ({ ...prev, hide_ip: !prev.hide_ip }))}
                  className={`cursor-pointer border rounded p-4 flex items-start gap-3 transition-all sm:col-span-2 ${
                    formData.hide_ip 
                      ? 'bg-[#ca8100]/10 border-[#f59e0b] shadow-[inset_0_0_0_1px_#f59e0b]' 
                      : 'bg-[#1b1c20] border-[#2d3038] hover:border-[#9ca3af]'
                  }`}
                >
                  <div className={`mt-0.5 ${formData.hide_ip ? 'text-[#f59e0b]' : 'text-[#2d3038]'}`}>
                    {formData.hide_ip ? <CheckSquare size={18} /> : <Square size={18} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <EyeOff size={14} className={formData.hide_ip ? 'text-[#f59e0b]' : 'text-[#9ca3af]'} />
                      <h4 className="font-bold text-[#f3f4f6]">Hide IP Address</h4>
                    </div>
                    <p className="text-[11px] text-[#9ca3af]">Mask the server IP on the public list. Players must join your Discord to get whitelisted and view the address.</p>
                  </div>
                </div>
              )}

            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono flex justify-between items-center">
              <span className="flex items-center gap-2">Gamemodes</span>
              <span className="text-[#2d3038]">{formData.gamemodes.length} Selected</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {GAMEMODES.map(mode => {
                const isSelected = formData.gamemodes.includes(mode.toLowerCase());
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => toggleGamemode(mode.toLowerCase())}
                    className={`mc-btn ${isSelected ? '' : 'mc-btn--secondary'} text-xs font-readable px-3 py-1.5 rounded transition-all active:translate-y-[2px] active:shadow-none ${
                      isSelected 
                        ? 'bg-[#3ca44a] text-[#00320b] border border-[#47c458] shadow-[0_2px_0_0_#1e5c2b]' 
                        : 'bg-[#1b1c20] text-[#9ca3af] border border-[#2d3038] hover:border-[#9ca3af] shadow-[0_2px_0_0_#0c0d0e]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
                Website
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                  <LinkIcon size={14} />
                </span>
                <input
                  type="url"
                  name="website_link"
                  value={formData.website_link}
                  onChange={handleChange}
                  className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2 pl-9 pr-3 text-xs text-[#f3f4f6] focus:outline-none focus:border-[#3ca44a] transition-colors"
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
                Discord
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
                  className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2 pl-9 pr-3 text-xs text-[#f3f4f6] focus:outline-none focus:border-[#5865F2] transition-colors"
                  placeholder="https://discord.gg/..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
                YouTube
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3 flex items-center text-[#2d3038]">
                  <Youtube size={18} />
                </span>
                <input
                  type="url"
                  name="youtube_link"
                  value={formData.youtube_link}
                  onChange={handleChange}
                  className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-2 pl-9 pr-3 text-xs text-[#f3f4f6] focus:outline-none focus:border-[#ff0000] transition-colors"
                  placeholder="https://youtube.com/..."
                />
              </div>
            </div>
          </div>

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
                maxLength={400}
                value={formData.description}
                onChange={handleChange}
                className="w-full bg-[#16171b] shadow-[inset_0_2px_0_0_rgba(0,0,0,0.6)] border border-[#2d3038] rounded py-3 pl-9 pr-4 text-sm text-[#f3f4f6] focus:outline-none focus:border-[#3ca44a] transition-colors resize-y"
                placeholder="Step into a vast custom-built fantasy universe featuring custom items, active dungeons, zero pay-to-win mechanics..."
              ></textarea>
            </div>
            <div className="flex justify-end items-center text-[10px] font-mono text-[#2d3038]">
              <span>{formData.description.length} / 400 chars</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#2d3038]">
            <div>
              <label className="text-[10px] font-black text-[#9ca3af] uppercase tracking-wider font-mono">
                Server Branding <span className="text-[#6b7280] normal-case tracking-normal font-normal">(optional)</span>
              </label>
              <p className="text-[11px] text-[#6b7280] mt-1">
                Upload a logo and a wide banner. The banner replaces the description on listing cards.
                Images are stored on Cloudinary, not in our database.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5">
              <ImageUploadField
                kind="logo"
                label="Server Logo"
                value={formData.logo_public_id ? { url: formData.logo_url, publicId: formData.logo_public_id } : null}
                onChange={handleAssetChange('logo')}
                hint="Shown at 48×48 on cards."
              />
              <ImageUploadField
                kind="banner"
                label="Listing Banner"
                value={formData.banner_public_id ? { url: formData.banner_url, publicId: formData.banner_public_id } : null}
                onChange={handleAssetChange('banner')}
                hint="Replaces the description on listing cards."
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#2d3038] pt-6 mt-6">
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="mc-btn mc-btn--secondary text-xs font-black uppercase font-mono text-[#9ca3af] hover:text-[#f3f4f6] px-4 py-2.5 flex items-center gap-2 transition-colors"
            >
              <X size={16} /> Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="mc-btn bg-[#3ca44a] hover:bg-[#47c458] border border-[#47c458] text-[#00320b] font-black text-xs px-8 py-3.5 rounded flex items-center justify-center gap-2 uppercase tracking-wider font-mono shadow-[0_4px_0_0_#1e5c2b] active:shadow-[0_0_0_0_transparent] active:translate-y-[4px] transition-all disabled:opacity-50 disabled:pointer-events-none"
            >
              {saving ? <Activity size={16} className="animate-spin" /> : <Save size={16} />}
              {saving ? 'Processing...' : 'Submit Server'}
            </button>
          </div>

        </form>
      </div>
      <aside className="lg:col-span-4 space-y-6 pt-4 lg:pt-14"></aside>
    </main>
  );
}

export default function AddServerPage() {
  return (
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      <Navbar />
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