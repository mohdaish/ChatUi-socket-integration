import React, { useState, useEffect } from "react";
import ChatUI from "./ChatUI";
import Login from "./auth/Login";
import Signup from "./auth/Signup";
import UserList from "./components/UserList";
import { io } from "socket.io-client";
import Sidebar from "./components/Sidebar"
import { Menu } from "lucide-react";
// import Attachments from "./components/Attachments";

// socket connection
const socket = io(
  process.env.REACT_APP_BACKEND_URL || "http://localhost:3001",
  { transports: ["websocket"] }
);

function App() {
  const [user, setUser] = useState(null);
   const [sidebarOpen, setSidebarOpen] = useState(false);
  const [page, setPage] = useState("login"); // "login" | "signup" | "app"
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);

  // Auto login if token exists
  useEffect(() => {
    const storedUser = sessionStorage.getItem("user");
    if (storedUser) {
      const parsed = JSON.parse(storedUser);
      setUser(parsed);
      setPage("app");
    } else {
      setPage("login");
    }
  }, []);

  useEffect(() => {
    if (user?._id) {
      console.log("🔌 Setting online:", user._id);
      socket.emit("setOnline", user._id);
    }
  }, [user]);

  const handleLogin = (userId, fullName, token) => {
    const userObj = { _id: userId, fullName, token };
    sessionStorage.setItem("user", JSON.stringify(userObj));
    setUser(userObj);
    setPage("app");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    setUser(null);
    setPage("login");
  };

  const handleSelectUser = (otherUser) => {
    setSelectedUser(otherUser);
  };

  // ----- Auth Pages -----
  if (!user) {
    return page === "signup" ? (
      <Signup onSwitch={setPage} />
    ) : (
      <Login onLogin={handleLogin} onSwitch={setPage} />
    );
  }

  // ----- Main Layout -----
  if (page === "app") {
     return (
    <div className="h-screen flex flex-col overflow-hidden bg-gray-100">
      {/* ---------- HEADER (Visible on small screens) ---------- */}
      <div className="flex items-center justify-between bg-white p-3 border-b lg:hidden">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-md hover:bg-gray-100"
        >
          <Menu className="w-6 h-6 text-gray-700" />
        </button>
      
        <div className="w-6" />
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {/* ---------- SIDEBAR (Desktop only) ---------- */}
        <div className="hidden lg:block lg:w-1/6 border-r bg-white shadow-sm">
          <Sidebar onLogout={handleLogout} />
        </div>

        {/* ---------- MOBILE SIDEBAR ---------- */}
        <div
          className={`fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:hidden`}
        >
          <Sidebar onLogout={handleLogout} />
        </div>

        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black bg-opacity-30 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          ></div>
        )}

        {/* ---------- MAIN AREA ---------- */}
        <div className="flex flex-1 relative">
          {/* ---------- USER LIST ---------- */}
          <div
            className={`w-full md:w-1/3 lg:w-1/4 border-r bg-white transition-all duration-300
            ${
              selectedUser
                ? "hidden md:block" // hide user list on mobile if chat open
                : "block"
            }`}
          >
            <UserList
              currentUser={user}
              onSelectUser={handleSelectUser}
              setMessages={setMessages}
              selectedUser={selectedUser}
            />
          </div>

          {/* ---------- CHAT PANEL ---------- */}
          <div
            className={`absolute md:static inset-0 flex-1 bg-white transition-all duration-300
            ${
              selectedUser
                ? "translate-x-0"
                : "translate-x-full md:translate-x-0"
            }`}
           >
            {selectedUser ? (
              <ChatUI
                user={user}
                otherUser={selectedUser}
                socket={socket}
                onBack={() => setSelectedUser(null)}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-400 text-center px-4">
                Select a user to start chatting
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

  return null;
}

export default App;
