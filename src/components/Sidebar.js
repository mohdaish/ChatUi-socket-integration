import React from "react";
import { Power } from "lucide-react";

export default function Sidebar({ onLogout }) {
  return (
    <div className="h-full flex flex-col justify-between p-4 min-w-[220px] md:min-w-[250px] overflow-y-auto">

      {/* Top Section */}
      <div>
        {/* Logo Section */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-400 to-sky-400 rounded-md flex items-center justify-center text-white font-bold">
            M
          </div>
          <div>
            <div className="font-semibold">Modernize</div>
            <div className="text-xs text-gray-400">Admin</div>
          </div>
        </div>

        {/* Nav Menu */}
        <nav className="space-y-1 text-sm">
          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>🏠</span>
            <span>Home</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>🗂️</span>
            <span>Apps</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 bg-blue-50 text-blue-600">
            <span>💬</span>
            <span>Chats</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>📅</span>
            <span>Calendar</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>👥</span>
            <span>Users</span>
          </div>
        </nav>
      </div>

      {/* Bottom User Section */}
      <div className="mt-4">
        <div className="p-3 bg-gray-100 rounded-lg flex items-center justify-between">
          <div>
            <div className="font-medium">Mathew</div>
            <div className="text-xs text-gray-500">Designer</div>
          </div>

          {/* ✅ Logout Button */}
          <button
            onClick={onLogout}
            className="text-gray-600 hover:text-red-500 transition-colors"
            title="Logout"
          >
            <Power className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
