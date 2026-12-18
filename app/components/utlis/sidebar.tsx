import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Settings,
  MessageSquare,
  BarChart3,
  LogOut,
  Menu,
  X,
  Key,
} from "lucide-react";
import { ApiKeyCard } from "../ui/apiDialog";
import { authClient } from "@/lib/auth/auth-client";

function Sidebar() {
  const [active, setActive] = useState("Dashboard");
  const [isOpen, setIsOpen] = useState(true);
  const[user,setUser] = useState<any>()
  // Fetch the current session using Better Aut
  // h
  useEffect(() => {
    const fetchSession = async () => {

      const { data: session } = await authClient.getSession();
     const  user = session?.user;
      setUser(user)
    };
  })

  // Check if apiEncrypted is missing/null
  const isApiEncryptedMissing = !user?.apiEncrypted;

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Users", icon: Users },
    { name: "Messages", icon: MessageSquare },
    { name: "Analytics", icon: BarChart3 },
    { name: "Settings", icon: Settings },
  ];

  return (
    <aside
      className={`${
        isOpen ? "w-64" : "w-20"
      } min-h-screen bg-slate-900 text-white p-4 flex flex-col transition-all duration-300`}
    >
      {/* Logo and Toggle */}
      <div className="flex items-center justify-between mb-10">
        {isOpen && (
          <h1 className="text-2xl font-bold text-blue-400">
            MyPanel
          </h1>
        )}

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg hover:bg-slate-700"
          aria-label="Toggle sidebar"
        >
          {isOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              onClick={() => setActive(item.name)}
              title={!isOpen ? item.name : undefined}
              className={`w-full flex items-center gap-4 px-3 py-3 rounded-xl transition-colors ${
                active === item.name
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon size={22} />

              {isOpen && (
                <span className="font-medium">{item.name}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* API Key Card - Only shown if apiEncrypted is missing/null */}
      {isApiEncryptedMissing && (
        <div className="my-4 border-t border-slate-700 pt-4">
          {isOpen ? (
            <ApiKeyCard isOpen={isOpen} />
          ) : (
            <button
              type="button"
              title="API Key"
              aria-label="API Key"
              onClick={() => setIsOpen(true)}
              className="w-full flex justify-center rounded-xl p-3 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Key size={22} />
            </button>
          )}
        </div>
      )}

      {/* User Profile */}
      <div className="border-t border-slate-700 pt-4 mt-2">
        <div className="flex items-center gap-3 mb-4">
          {user?.image ? (
            <img
              src={user.image}
              alt={user.name || "User"}
              className="w-10 h-10 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 shrink-0 rounded-full bg-blue-500 flex items-center justify-center font-bold">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : "JD"}
            </div>
          )}

          {isOpen && (
            <div className="min-w-0">
              <p className="font-semibold truncate">{user?.name || "John Doe"}</p>
              <p className="text-xs text-slate-400 truncate">
                {user?.email || "Administrator"}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          className="w-full flex items-center gap-4 px-3 py-3 rounded-xl text-red-400 hover:bg-slate-800"
        >
          <LogOut size={22} />

          {isOpen && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
