"use client";

import { useState } from "react";
import {
  Bot,
  Plus,
  Menu,
  X,
  MessageSquare,
  Compass,
  Settings,
  PanelLeftClose,
} from "lucide-react";

const navItems = [
  { label: "Chat", icon: MessageSquare, active: true },
  { label: "Explore", icon: Compass, active: false },
];

export default function AppSidebar() {
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  function newChat() {
    window.dispatchEvent(new Event("new-chat"));
    setMobileOpen(false);
  }

  return (
    <>
      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle sidebar"
        className="fixed left-3 top-3 z-50 rounded-lg p-2 hover:bg-neutral-100 dark:hover:bg-neutral-900 md:hidden"
      >
        {mobileOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-neutral-200 bg-white transition-all duration-300 dark:border-neutral-800 dark:bg-neutral-950 ${
          mobileOpen
            ? "translate-x-0"
            : "-translate-x-full md:translate-x-0"
        } ${expanded ? "w-64" : "w-16"}`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-3 dark:border-neutral-800">
          {expanded && (
            <div className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-neutral-950">
                <Bot size={17} />
              </span>
              My AI
            </div>
          )}

          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            className="hidden rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 md:block"
          >
            <PanelLeftClose
              size={19}
              className={!expanded ? "rotate-180" : ""}
            />
          </button>
        </div>

        {/* New chat */}
        <div className="p-3">
          <button
            type="button"
            onClick={newChat}
            title="New chat"
            className={`flex w-full items-center gap-3 rounded-xl border border-neutral-200 px-3 py-2.5 text-sm hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-900 ${
              expanded ? "" : "justify-center"
            }`}
          >
            <Plus size={17} />
            {expanded && <span>New chat</span>}
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1 px-3">
          {expanded && (
            <p className="px-3 pb-2 text-xs uppercase tracking-wider text-neutral-400">
              Workspace
            </p>
          )}

          {navItems.map(({ label, icon: Icon, active }) => (
            <button
              key={label}
              type="button"
              title={label}
              onClick={() => setMobileOpen(false)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                active
                  ? "bg-neutral-100 text-neutral-950 dark:bg-neutral-900 dark:text-white"
                  : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              } ${expanded ? "" : "justify-center"}`}
            >
              <Icon size={17} />
              {expanded && <span>{label}</span>}
            </button>
          ))}
        </nav>

        {/* Bottom settings */}
        <div className="mt-auto border-t border-neutral-200 p-3 dark:border-neutral-800">
          <button
            type="button"
            title="Settings"
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
              expanded ? "" : "justify-center"
            }`}
          >
            <Settings size={17} />
            {expanded && <span>Settings</span>}
          </button>
        </div>
      </aside>
    </>
  );
}