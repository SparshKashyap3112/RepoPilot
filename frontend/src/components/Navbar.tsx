import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  Box,
  Activity,
  ShieldCheck,
  Bot,
  Search,
  FolderGit2,
  Network,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';
import { AUTH_USER_STORAGE_KEY } from '../pages/LoginPage';
import type { ConnectionStatus } from '../types/health';

interface NavbarProps {
  onToggleMobile: () => void;
  status: ConnectionStatus;
  latencyMs?: number | null;
  onOpenSearch?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleMobile,
  status,
  latencyMs,
  onOpenSearch,
}) => {
  const navigate = useNavigate();
  const { selectedRepository } = useRepository();
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  let authUser: { name?: string; handle?: string; email?: string } | null = null;
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (raw) authUser = JSON.parse(raw);
  } catch {
    authUser = null;
  }

  const displayName = authUser?.name || 'RepoPilot Lead';
  const displayHandle = authUser?.handle || '@engineer';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'RP';

  const handleSignOut = () => {
    try {
      localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setProfileOpen(false);
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 h-20 bg-[#050505]/90 backdrop-blur-md px-6 sm:px-8 flex items-center justify-between border-b border-white/[0.04]">
      {/* Left side: Mobile trigger + Navigation Pills */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobile}
          className="p-2.5 rounded-full bg-[#18181A] border border-white/5 text-zinc-400 hover:text-white lg:hidden cursor-pointer"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Top Navigation Pills (inspired by reference image) */}
        <div className="hidden md:flex items-center gap-2.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isActive
                  ? 'bg-[#1D1D20] text-white border border-white/10 shadow-sm'
                  : 'bg-[#141416] text-zinc-400 hover:text-white hover:bg-[#1C1C1F] border border-white/5'
              }`
            }
          >
            <Box className="w-4 h-4 text-[#B7FF55]" />
            <span>Overview</span>
          </NavLink>

          <NavLink
            to="/intel"
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isActive
                  ? 'bg-[#1D1D20] text-white border border-white/10 shadow-sm'
                  : 'bg-[#141416] text-zinc-400 hover:text-white hover:bg-[#1C1C1F] border border-white/5'
              }`
            }
          >
            <Activity className="w-4 h-4 text-[#FF9F1C]" />
            <span>Monitoring</span>
          </NavLink>

          <NavLink
            to="/review"
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isActive
                  ? 'bg-[#1D1D20] text-white border border-white/10 shadow-sm'
                  : 'bg-[#141416] text-zinc-400 hover:text-white hover:bg-[#1C1C1F] border border-white/5'
              }`
            }
          >
            <ShieldCheck className="w-4 h-4 text-[#B7FF55]" />
            <span>Code Review</span>
          </NavLink>

          <NavLink
            to="/agents"
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isActive
                  ? 'bg-[#1D1D20] text-white border border-white/10 shadow-sm'
                  : 'bg-[#141416] text-zinc-400 hover:text-white hover:bg-[#1C1C1F] border border-white/5'
              }`
            }
          >
            <Bot className="w-4 h-4 text-[#FF9F1C]" />
            <span>Agent Center</span>
          </NavLink>

          <NavLink
            to="/graph"
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${
                isActive
                  ? 'bg-[#1D1D20] text-white border border-white/10 shadow-sm'
                  : 'bg-[#141416] text-zinc-400 hover:text-white hover:bg-[#1C1C1F] border border-white/5'
              }`
            }
          >
            <Network className="w-4 h-4 text-[#B7FF55]" />
            <span>Graph</span>
          </NavLink>

          {/* Search Circular Button */}
          <button
            onClick={onOpenSearch}
            className="w-9 h-9 rounded-full bg-[#141416] border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-[#1C1C1F] transition-colors cursor-pointer"
            title="Quick Search (Ctrl+K)"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Right side: Repo indicator, Connection badge, Profile pill */}
      <div className="flex items-center gap-4">
        {selectedRepository && (
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#141416] border border-white/5 text-xs font-mono text-zinc-300">
            <FolderGit2 className="w-3.5 h-3.5 text-[#B7FF55]" />
            <span className="max-w-[130px] truncate text-white font-medium">{selectedRepository.name}</span>
          </div>
        )}

        {/* Online Status Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#141416] border border-white/5 text-[11px] font-mono">
          <span
            className={`w-2 h-2 rounded-full ${
              status === 'connected' ? 'bg-[#B7FF55] shadow-[0_0_8px_#B7FF55]' : 'bg-[#FF9F1C]'
            }`}
          />
          <span className="text-zinc-400">
            {status === 'connected' ? (latencyMs ? `${latencyMs}ms` : 'Online') : 'Checking'}
          </span>
        </div>

        {/* User Profile Pill (matching screenshot) */}
        <div ref={profileRef} className="relative pl-2">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
            aria-label="Workspace Account Menu"
          >
            <div className="hidden md:flex flex-col text-right">
              <span className="text-xs font-bold text-white tracking-tight">{displayName}</span>
              <span className="text-[10px] text-zinc-400 font-mono">{displayHandle}</span>
            </div>

            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#222226] to-[#333338] border border-white/10 flex items-center justify-center font-heading font-bold text-xs text-[#B7FF55] shadow-inner">
                {initials}
              </div>
              {/* Red/Orange Notification Dot with count */}
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF5C5C] text-black font-bold text-[9px] flex items-center justify-center shadow-md">
                2
              </span>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#18181B] border border-white/10 shadow-2xl py-2 z-50">
              <div className="px-4 py-2 border-b border-white/[0.06]">
                <div className="text-xs font-semibold text-white truncate">{displayName}</div>
                <div className="text-[10px] font-mono text-zinc-400 truncate">
                  {authUser?.email || 'Local Workspace Session'}
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:text-[#B7FF55] hover:bg-white/5 flex items-center gap-2 transition-colors cursor-pointer mt-1"
              >
                {authUser ? (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Open Login Screen</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
