import React, { useState, useEffect } from "react";
import ChatUI from "./ChatUI";
import Login from "./auth/Login";
import Signup from "./auth/Signup";
import UserList from "./components/UserList";
import { io } from "socket.io-client";
import Sidebar from "./components/Sidebar"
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
      <div className="h-screen flex overflow-hidden bg-gray-100">
       {/* ✅ Sidebar (your real one) */}
        <div className="w-1/6 border-r bg-white shadow-sm">
          <Sidebar onLogout={handleLogout} />
        </div>
          {/* <nav className="px-4">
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
          </nav> */}
       

        {/* ✅ User List — scrollable */}
        <div className="w-1/4 border-r bg-white ">
          <UserList
            currentUser={user}
            onSelectUser={handleSelectUser}
            setMessages={setMessages}
          />
        </div>

        {/* ✅ Chat section — fixed in place */}
        <div className="flex-1 border-r bg-white flex flex-col">
          {selectedUser ? (
            <ChatUI
              user={user}
              otherUser={selectedUser}
              socket={socket}
              onBack={() => setSelectedUser(null)}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              Select a user to start chatting
            </div>
          )}
        </div>

        
      </div>
    );
  }

  return null;
}

export default App;
