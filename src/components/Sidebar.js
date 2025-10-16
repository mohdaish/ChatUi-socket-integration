import React from "react";
import { Power } from "lucide-react";

export default function Sidebar({ onLogout }) {
 return (
  <div className="h-full flex flex-col justify-between p-4 min-w-[220px] md:min-w-[250px] overflow-y-auto">

    {/* Top Section */}
    <div>
      {/* Logo Section */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-gradient-to-br from-indigo-400 to-sky-400 rounded-md flex items-center justify-center text-white font-bold text-base lg:text-lg">
          M
        </div>
        <div className="leading-tight">
          <div className="font-semibold text-sm lg:text-base">Modernize</div>
          <div className="text-[10px] lg:text-xs text-gray-400">Admin</div>
        </div>
      </div>

      {/* Nav Menu */}
      <nav className="space-y-1 text-xs lg:text-sm">
        <div className="px-2 py-2 rounded-md flex items-center gap-2 lg:gap-3 hover:bg-gray-100 cursor-pointer">
          <span className="text-base lg:text-lg">🏠</span>
          <span>Home</span>
        </div>

        <div className="px-2 py-2 rounded-md flex items-center gap-2 lg:gap-3 hover:bg-gray-100 cursor-pointer">
          <span className="text-base lg:text-lg">🗂️</span>
          <span>Apps</span>
        </div>

        <div className="px-2 py-2 rounded-md flex items-center gap-2 lg:gap-3 bg-blue-50 text-blue-600">
          <span className="text-base lg:text-lg">💬</span>
          <span>Chats</span>
        </div>

        <div className="px-2 py-2 rounded-md flex items-center gap-2 lg:gap-3 hover:bg-gray-100 cursor-pointer">
          <span className="text-base lg:text-lg">📅</span>
          <span>Calendar</span>
        </div>

        <div className="px-2 py-2 rounded-md flex items-center gap-2 lg:gap-3 hover:bg-gray-100 cursor-pointer">
          <span className="text-base lg:text-lg">👥</span>
          <span>Users</span>
        </div>
      </nav>
    </div>

    {/* Bottom User Section */}
   <div className="mt-4">
  <div className="p-2 lg:p-3 bg-gray-100 rounded-lg flex items-center justify-between gap-2 lg:gap-3">
    <div className="flex flex-col leading-tight">
      <div className="font-medium text-[10px] md:text-xs lg:text-sm xl:text-base">
        Mathew
      </div>
      <div className="text-[7px] md:text-[9px] lg:text-xs text-gray-500">
        Designer
      </div>
    </div>

    {/* ✅ Logout Button */}
    <button
      onClick={onLogout}
      className="text-gray-600 hover:text-red-500 transition-colors shrink-0"
      title="Logout"
    >
      <Power className="w-3 h-3 md:w-4 md:h-4 lg:w-5 lg:h-5" />
    </button>
  </div>
</div>

  </div>
);

}
