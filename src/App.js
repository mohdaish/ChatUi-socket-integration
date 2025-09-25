import React, { useState, useEffect } from "react";
import ChatUI from "./ChatUI";
import Login from "./auth/Login";
import Signup from "./auth/Signup";
import UserList from "./components/UserList";
import { io } from "socket.io-client";
// import Attachments from "./components/Attachments";

// socket connection
const socket = io(
  process.env.REACT_APP_BACKEND_URL || "http://localhost:3001",
  { transports: ["websocket"] }
);

function App() {
  const [user, setUser] = useState(null);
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
      <div className="h-screen flex bg-gray-100">
        {/* Sidebar (static for now) */}
        <div className="w-1/6 border-r bg-white shadow-sm">
          <div className="p-4 font-bold text-blue-600">MyApp</div>
          <nav className="px-4">
            <ul className="space-y-2">
              <li className="text-gray-600 hover:text-blue-600 cursor-pointer">Chats</li>
              <li className="text-gray-600 hover:text-blue-600 cursor-pointer">Contacts</li>
              <li className="text-gray-600 hover:text-blue-600 cursor-pointer">Settings</li>
              <li
                className="text-red-500 cursor-pointer mt-4"
                onClick={handleLogout}
              >
                Logout
              </li>
            </ul>
          </nav>
        </div>

        {/* User List */}
        <div className="w-1/4 border-r bg-white">
          <UserList
            currentUser={user}
            onSelectUser={handleSelectUser}
            setMessages={setMessages}
          />
        </div>

        {/* Chat Section */}
        <div className="flex-1 border-r bg-white">
          {selectedUser ? (
            <ChatUI
              user={user}
              otherUser={selectedUser}
              socket={socket}
              onBack={() => setSelectedUser(null)}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400">
              Select a user to start chatting
            </div>
          )}
        </div>

        {/* Attachments */}
        {/* <div className="w-1/4 bg-gray-50 p-4 border-l">
          <h3 className="text-lg font-semibold text-gray-700 mb-3">Attachments</h3>
          {messages.length > 0 ? (
            <ul className="space-y-2">
              {messages
                .filter((msg) => msg.type === "file" || msg.type === "image")
                .map((msg, idx) => (
                  <li key={idx} className="flex items-center gap-2 p-2 bg-white rounded shadow">
                    <span className="text-sm text-gray-600 truncate">{msg.fileName || "File"}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500">No attachments yet</p>
          )}
        </div> */}
      </div>
    );
  }

  return null;
}

export default App;
