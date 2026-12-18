"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Bot,
  Plus,
  Menu,
  X,
  Settings,
  PanelLeftClose,
  LogOut,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useTRPC } from "@/trpc/client";
import { ApiKeyCard } from "../ui/apiDialog";

export default function AppSidebar() {
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("sidebar-width-change", {
        detail: { width: expanded ? 256 : 64 },
      }),
    );
  }, [expanded]);

  useEffect(() => {
    return () => {
      window.dispatchEvent(
        new CustomEvent("sidebar-width-change", {
          detail: { width: 0 },
        }),
      );
    };
  }, []);

  // AuthProvider loads the session once for the whole app.
  const { user, signOut } = useAuthStore();
  const isLoggedIn = Boolean(user);
  const trpc = useTRPC();

  const sessionsQuery = useQuery({
    ...trpc.chat.listSessions.queryOptions(),
    enabled: isLoggedIn,
  });

  function newChat() {
    console.log("💬 [AppSidebar] Triggering new chat event.");
    window.dispatchEvent(new Event("new-chat"));
    setMobileOpen(false);
  }

  const handleSignOut = async () => {
    console.log("🚪 [AppSidebar] Sign out initiated.");
    await signOut();
    setMobileOpen(false);
  };

  return (
    <>
      {/* Mobile toggle */}
      <button
        type="button"
        onClick={() => {
          console.log("📱 [AppSidebar] Toggling mobile sidebar:", !mobileOpen);
          setMobileOpen(!mobileOpen);
        }}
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
          onClick={() => {
            console.log("📱 [AppSidebar] Closing mobile sidebar backdrop.");
            setMobileOpen(false);
          }}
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
              Ai policy Seeker
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              console.log("📐 [AppSidebar] Toggling expanded state:", !expanded);
              setExpanded(!expanded);
            }}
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

        {/* Saved Chat Session Titles */}
        {isLoggedIn && expanded && (
          <div className="mt-4 flex-1 overflow-y-auto px-3">
            <p className="px-3 pb-2 text-xs uppercase tracking-wider text-neutral-400">
              Chat Sessions
            </p>
            {sessionsQuery.isLoading ? (
              <p className="px-3 py-2 text-xs text-neutral-400">
                Loading sessions...
              </p>
            ) : sessionsQuery.data && sessionsQuery.data.length > 0 ? (
              <div className="space-y-1">
                {sessionsQuery.data.map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    title={session.title}
                    onClick={() => {
                      window.dispatchEvent(
                        new CustomEvent("select-chat-session", {
                          detail: { title: session.title },
                        }),
                      );
                      setMobileOpen(false);
                    }}
                    className="flex w-full items-center rounded-xl px-3 py-2 text-left text-xs text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                  >
                    <span className="truncate">{session.title}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="px-3 py-2 text-xs text-neutral-400">
                No chat sessions yet
              </p>
            )}
          </div>
        )}

        {/* Bottom Profile & Actions */}
        <div className="mt-auto border-t border-neutral-200 p-2 dark:border-neutral-800 space-y-2">
          {/* API Key Card - Appears only if apiEncrypted is missing/null */}
          {isLoggedIn && !user?.apiEncrypted && (
            <div className="px-1">
              <ApiKeyCard isOpen={expanded} />
            </div>
          )}

          {isLoggedIn ? (
            <div
              className={`flex items-center gap-2 rounded-xl p-1.5 ${
                expanded ? "justify-between" : "flex-col items-center gap-3"
              }`}
            >
              {/* User Avatar & Info on the Left */}
              <div className="flex items-center gap-2.5 overflow-hidden">
                {user?.image ? (
                  <img
                    src={user.image}
                    alt={user.name || "User Avatar"}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-xs font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                    {user?.name?.[0]?.toUpperCase() || "U"}
                  </div>
                )}

                {expanded && (
                  <div className="flex flex-col truncate">
                    <span className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
                      {user?.name || "User"}
                    </span>
                    <span className="truncate text-[10px] text-neutral-500">
                      {user?.email || ""}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons on the Right */}
              <div
                className={`flex items-center ${
                  expanded ? "gap-1" : "flex-col gap-2"
                }`}
              >
                <button
                  type="button"
                  title="Settings"
                  onClick={() => console.log("⚙️ [AppSidebar] Settings button clicked.")}
                  className="rounded-lg p-2 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-900 dark:hover:text-white transition-colors"
                >
                  <Settings size={17} />
                </button>

                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Log out"
                  className="rounded-lg p-2 text-neutral-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                >
                  <LogOut size={17} />
                </button>
              </div>
            </div>
          ) : (
            expanded && (
              <Link
                href="/login"
                className="block rounded-xl px-3 py-2 text-center text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
              >
                Sign in
              </Link>
            )
          )}
        </div>
      </aside>
    </>
  );
}
