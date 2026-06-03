"use client";

import React, { useState } from "react";
import { LayoutDashboard, Plus, Binary, Cpu, Settings as SettingsIcon, ChevronLeft, ChevronRight } from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  systemStatus: string;
}

export default function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "new-extraction", label: "New Extraction", icon: Plus },
    { id: "explorer", label: "Data & Logs", icon: Binary },
    { id: "settings", label: "Settings", icon: SettingsIcon },
  ];

  return (
    <aside className={`border-r border-[#484848]/20 bg-[#131313] flex flex-col font-sans select-none shrink-0 h-screen sticky top-0 transition-all duration-300 ${isCollapsed ? "w-16" : "w-56"}`}>
      {/* Brand Header */}
      <div className={`h-16 border-b border-[#484848]/20 flex items-center px-5 gap-2 shrink-0 ${isCollapsed ? "justify-center" : ""}`}>
        <Cpu className="text-[#9ecaff] w-4.5 h-4.5 shrink-0" />
        {!isCollapsed && (
          <span className="font-bold tracking-wider text-[#9ecaff] text-sm uppercase font-mono truncate">
            Auto Parse
          </span>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-x-hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 py-2.5 text-xs font-medium tracking-wide uppercase transition-all duration-150 border border-transparent cursor-pointer ${
                isCollapsed ? "justify-center px-0" : "px-4"
              } ${
                isActive
                  ? "bg-[#9ecaff]/15 text-[#9ecaff] border-[#9ecaff]/20 font-bold"
                  : "text-[#acabaa] hover:text-[#e7e5e5] hover:bg-[#191a1a]"
              }`}
              title={isCollapsed ? item.label : undefined}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-[#9ecaff]" : "text-[#767575]"}`} />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Collapse Toggle Footer */}
      <div className="p-3 border-t border-[#484848]/10 bg-[#0e0e0e]/20 flex justify-center shrink-0">
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="text-[#767575] hover:text-[#9ecaff] p-1.5 transition-colors cursor-pointer"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
}
