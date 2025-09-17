import React, { useState } from "react";
import axios from "axios";

export default function Login({ onLogin, onSwitch }) {
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const API_URL = process.env.REACT_APP_BACKEND_URL;

  const handleLogin = async () => {
    try {
      const res = await axios.post(`${API_URL}/api/login`, { email, password });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("userId", res.data.userId);
      onLogin(res.data.userId, res.data.fullName);
    } catch (err) {
      alert(err.response?.data?.error || "Login failed");
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 border rounded-lg max-w-sm mx-auto mt-20">
      <h2 className="text-xl font-bold">Login</h2>
      <input
        className="border p-2 rounded"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        className="border p-2 rounded"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button
        className="bg-green-500 text-white py-2 rounded"
        onClick={handleLogin}
      >
        Login
      </button>
      <p>
        Don’t have an account?{" "}
        <button className="text-blue-600" onClick={() => onSwitch("signup")}>
          Signup
        </button>
      </p>
    </div>
  );
}
