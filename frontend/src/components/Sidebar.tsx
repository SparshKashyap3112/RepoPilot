import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  Code2,
  ShieldCheck,
  Bot,
  CheckSquare,
  BarChart3,
  Settings,
  Plus,
  Compass,
  Network,
} from 'lucide-react';

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onQuickAction?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobileOpen,
  onCloseMobile,
  onQuickAction,
}) => {
  const navigate = useNavigate();

  const navItems = [
    { name: 'Overview', to: '/', icon: Compass },
    { name: 'Repositories', to: '/repositories', icon: FolderGit2 },
    { name: 'AI Code Review', to: '/review', icon: ShieldCheck },
    { name: 'Code Intel & RAG', to: '/intel', icon: Code2 },
    { name: 'Agent Center', to: '/agents', icon: Bot },
    { name: 'Testing & Docs', to: '/testing', icon: CheckSquare },
    { name: 'Analytics', to: '/analytics', icon: BarChart3 },
    { name: 'Dependency Graph', to: '/graph', icon: Network },
    { name: 'Settings', to: '/settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar strip */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-20 bg-[#080808] border-r border-white/[0.06] flex flex-col items-center py-6 justify-between transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Logo Circle */}
        <div className="flex flex-col items-center gap-6">
          <NavLink
            to="/"
            onClick={onCloseMobile}
            className="w-11 h-11 rounded-full bg-[#1A1A1D] border border-white/10 flex items-center justify-center font-heading font-black text-white text-base tracking-tighter hover:border-[#B7FF55] transition-colors group relative"
          >
            <span className="group-hover:text-[#B7FF55] transition-colors">RP</span>
            {/* Tooltip */}
            <div className="fixed left-20 px-2.5 py-1 rounded-md bg-[#1C1C1F] text-white text-[11px] font-medium border border-white/10 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-2xl ml-2">
              RepoPilot Home
            </div>
          </NavLink>

          {/* Navigation Icon Buttons */}
          <nav className="flex flex-col items-center gap-3.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 relative group ${
                      isActive
                        ? 'bg-[#B7FF55] text-black shadow-[0_0_18px_rgba(183,255,85,0.35)] font-bold'
                        : 'bg-[#18181A] text-zinc-400 hover:text-white hover:bg-[#232327] border border-white/5'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />

                  {/* Tooltip on hover */}
                  <div className="fixed left-20 px-2.5 py-1 rounded-md bg-[#1C1C1F] text-white text-[11px] font-medium border border-white/10 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-2xl ml-2">
                    {item.name}
                  </div>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom Quick Action Plus Button */}
        <div className="flex flex-col items-center">
          <button
            onClick={() => {
              onCloseMobile();
              if (onQuickAction) {
                onQuickAction();
              } else {
                navigate('/repositories');
              }
            }}
            title="Import Repository"
            className="w-11 h-11 rounded-full bg-[#18181A] border border-white/10 text-white hover:bg-[#B7FF55] hover:text-black hover:border-[#B7FF55] hover:shadow-[0_0_15px_rgba(183,255,85,0.4)] transition-all duration-200 flex items-center justify-center group relative cursor-pointer"
          >
            <Plus className="w-5 h-5 transition-transform group-hover:rotate-90 duration-200" />
            <div className="fixed left-20 px-2.5 py-1 rounded-md bg-[#1C1C1F] text-white text-[11px] font-medium border border-white/10 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-2xl ml-2">
              Add Repository
            </div>
          </button>
        </div>
      </aside>
    </>
  );
};
