import React, { useState } from 'react';
import Login from './Login';
import Register from './Register';

export default function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-6 sm:p-12 overflow-y-auto">
      <div className="w-full max-w-sm">
        {isLogin ? (
          <Login onToggle={() => setIsLogin(false)} />
        ) : (
          <Register onToggle={() => setIsLogin(true)} />
        )}
      </div>
    </div>
  );
}
