'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  RiCodeSSlashLine,
  RiApps2Line,
  RiKey2Line,
  RiTerminalBoxLine,
  RiBookOpenLine,
  RiFileSearchLine,
  RiShieldKeyholeLine,
  RiPulseLine,
} from 'react-icons/ri';

const TABS = [
  { href: '/admin/developers', label: 'Overview', icon: RiCodeSSlashLine },
  { href: '/admin/developers/applications', label: 'Applications', icon: RiApps2Line },
  { href: '/admin/developers/credentials', label: 'API Credentials', icon: RiKey2Line },
  { href: '/admin/developers/webhooks', label: 'Webhooks', icon: RiPulseLine },
  { href: '/admin/developers/explorer', label: 'API Explorer', icon: RiTerminalBoxLine },
  { href: '/admin/developers/docs', label: 'Documentation', icon: RiBookOpenLine },
  { href: '/admin/developers/logs', label: 'Request Logs', icon: RiFileSearchLine },
  { href: '/admin/developers/settings', label: 'Settings', icon: RiShieldKeyholeLine },
];

export function DeveloperPortalHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="space-y-4 mb-6">
      <div className="bg-[#111111] text-white rounded-2xl p-5 sm:p-6 border border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 bg-[#F4C41C]/15 text-[#F4C41C] border border-[#F4C41C]/30 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider mb-2">
            <span>PRINT BAZAAR DEVELOPER PLATFORM V1.1</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight !text-white">{title}</h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">{subtitle}</p>
        </div>
        {action ? <div className="flex-shrink-0">{action}</div> : null}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                active
                  ? 'bg-[#F4C41C] text-black border-[#111111] shadow-sm'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 hover:text-black'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
