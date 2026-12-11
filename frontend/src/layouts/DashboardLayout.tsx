import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { useHealthCheck } from '../hooks/useHealthCheck';

export const DashboardLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const health = useHealthCheck();

  return (
    <div className="min-h-screen bg-[#050505] text-[#FFFFFF] flex">
      {/* Sleek Compact Vertical Sidebar */}
      <Sidebar
        isMobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      {/* Main Content Shell with 80px left padding for desktop sidebar */}
      <div className="flex-1 lg:pl-20 flex flex-col min-w-0 bg-[#050505]">
        <Navbar
          onToggleMobile={() => setMobileOpen(!mobileOpen)}
          status={health.status}
          latencyMs={health.latencyMs}
        />

        <main className="flex-1 p-5 sm:p-7 lg:p-9 max-w-[1700px] w-full mx-auto">
          <Outlet context={{ health }} />
        </main>
      </div>
    </div>
  );
};
