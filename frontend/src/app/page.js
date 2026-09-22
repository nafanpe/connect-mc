'use client';

import { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { serverAPI } from '@/services/apiService';
import { useToast } from '@/context/ToastContext';
import Navbar from '@/components/Navbar';
import ServerCard from '@/components/ServerCard';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';

export default function Home() {
  const { showToast } = useToast();
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState(null);

  useEffect(() => {
    loadServers();
  }, []);

  const loadServers = async () => {
    try {
      setLoading(true);
      const res = await serverAPI.getAll();
      setServers(res.data.servers || []);
    } catch (err) {
      console.error('Failed to load servers:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (id) => {
    try {
      setVotingId(id);
      
      // Force the UI to wait at least 600ms for the tactile button effect
      await Promise.all([
        serverAPI.voteServer(id),
        new Promise((resolve) => setTimeout(resolve, 600))
      ]);
      
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, votes: (s.votes || 0) + 1 } : s))
      );
      
      showToast("Vote cast successfully!", "success");
      
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Failed to submit vote. Please login first.';
      showToast(errorMessage, "error");
    } finally {
      setVotingId(null);
    }
  };

  return (
    // Base Floor (Void Canvas)[cite: 15]
    <div className="min-h-screen bg-[#121316] text-[#e3e2e7] flex flex-col selection:bg-[#3ca44a] selection:text-[#00320b]">
      
      <Navbar />

      {/* Hero Header */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-8 w-full border-b border-[#2d3038] mb-8 bg-[#121316]">
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-[#f3f4f6] font-sans">
          Mallu Minecraft Servers List
        </h1>
        <p className="text-[#9ca3af] text-base mt-2 font-sans max-w-2xl">
          Discover and vote for top multiplayer Malayalam Minecraft servers across Kerala. 
          Built for the community, ranked by the players.
        </p>
      </section>

      {/* Main Content Layout Grid[cite: 15] */}
      <main className="max-w-7xl mx-auto px-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-8 w-full flex-1">
        
        {/* Ranked Feed (8 columns)[cite: 15] */}
        <div className="lg:col-span-8">
          <div className="flex justify-between items-center mb-6 pb-3 border-b border-[#2d3038]">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#f3f4f6] font-mono flex items-center gap-2">
              <span className="w-2 h-6 bg-[#3ca44a] inline-block rounded-sm"></span>
              Top Ranked Servers
            </h2>
            <span className="text-xs text-[#9ca3af] font-mono bg-[#16171b] px-2 py-1 rounded border border-[#2d3038]">
              Sorted by Votes
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] font-mono text-sm">
              <Search className="animate-pulse mb-3 text-[#3ca44a]" size={24} />
              Loading server registry...
            </div>
          ) : servers.length === 0 ? (
            <div className="text-center py-16 bg-[#1b1c20] border border-[#2d3038] border-dashed rounded text-[#9ca3af] text-sm font-mono">
              No Minecraft servers listed yet. Be the first to add one!
            </div>
          ) : (
            <div className="space-y-4">
              {servers.map((server, index) => (
                <ServerCard
                  key={server.id}
                  server={server}
                  rank={index + 1}
                  onVote={handleVote}
                  isVoting={votingId === server.id}
                />
              ))}
            </div>
          )}
        </div>

        {/* Action Sidebar (4 columns)[cite: 15] */}
        <Sidebar />
      </main>

      <Footer />
    </div>
  );
}