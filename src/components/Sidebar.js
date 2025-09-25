import React from "react";

export default function Sidebar() {
  return (
    <div className="h-full flex flex-col justify-between p-4">
      <div>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-400 to-sky-400 rounded-md flex items-center justify-center text-white font-bold">
            M
          </div>
          <div>
            <div className="font-semibold">Modernize</div>
            <div className="text-xs text-gray-400">Admin</div>
          </div>
        </div>

        <nav className="space-y-1 text-sm">
          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>🏠</span>
            <span>Home</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 hover:bg-gray-100 cursor-pointer">
            <span>🗂️</span>
            <span>Apps</span>
          </div>

          <div className="px-2 py-2 rounded-md flex items-center gap-3 bg-blue-50 text-blue-600 rounded-lg">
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

      <div className="mt-4">
        <div className="p-3 bg-gray-100 rounded-lg flex items-center justify-between">
          <div>
            <div className="font-medium">Mathew</div>
            <div className="text-xs text-gray-500">Designer</div>
          </div>
          <button className="text-gray-600">⏻</button>
        </div>
      </div>
    </div>
  );
}
