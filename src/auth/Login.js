import React, { useState } from "react";
import axios from "axios";

export default function Login({ onLogin, onSwitch }) {
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");
const [errorPopup, setErrorPopup] = useState(null);
const API_URL = process.env.REACT_APP_BACKEND_URL;

  const handleLogin = async () => {
    try {
      const res = await axios.post(`${API_URL}/api/login`, { email, password });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("userId", res.data.userId);
      onLogin(res.data.userId, res.data.fullName);
    } catch (err) {
       setErrorPopup(err.response?.data?.error || "Login failed");
    }
  };

  return (
    <div className="flex flex-col gap-3 p-4 border rounded-lg max-w-sm mx-auto mt-20 relative">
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
        className="bg-green-500 text-white py-2 rounded disabled:opacity-50"
        onClick={handleLogin}
        disabled={!!errorPopup} // disable while popup is shown
      >
        Login
      </button>
      <p>
        Don’t have an account?{" "}
        <button className="text-blue-600" onClick={() => onSwitch("signup")}>
          Signup
        </button>
      </p>
      {/* Custom error popup */}
      {errorPopup && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-5 rounded-xl shadow-2xl max-w-2xl w-[300px] text-center">
  <p className="mb-6 text-red-600 font-bold text-xl">{errorPopup}</p>
  <button
    className="bg-blue-600 text-white px-6 py-3 rounded-lg text-lg hover:bg-blue-700"
    onClick={() => setErrorPopup(null)} // close popup
  >
    OK
  </button>
</div>

        </div>
      )}
    </div>
  );
}