import React, { useState } from 'react';
import { useAuth } from '../../lib/AuthContext';
import { motion } from 'motion/react';
import { Mail, Lock, Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

interface LoginProps {
  onToggle: () => void;
}

export default function Login({ onToggle }: LoginProps) {
  const { loginWithEmail, loginWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast.error("Preencha todos os campos");
      return;
    }

    setLoading(true);
    try {
      await loginWithEmail(formData.email, formData.password);
      toast.success("Login realizado!");
    } catch (error: any) {
      // Security rule: generic error message
      toast.error("E-mail ou senha inválidos");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await loginWithGoogle();
      toast.success("Bem-vindo de volta!");
    } catch (error: any) {
      toast.error("Erro no login com Google");
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-sm mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-black text-[#00d4ff] tracking-tighter uppercase italic">Pronto</h2>
        <p className="text-gray-400 text-sm mt-2">Acesse sua conta para continuar</p>
      </div>

      <form onSubmit={handleEmailLogin} className="flex flex-col gap-4">
        <div className="relative">
          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
          <input 
            type="email"
            placeholder="Email"
            className="w-full bg-[#1a1a1a] border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all text-white"
            value={formData.email}
            onChange={(e) => setFormData({...formData, email: e.target.value})}
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input 
              type="password"
              placeholder="Senha"
              className="w-full bg-[#1a1a1a] border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all text-white"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
          </div>
          <button type="button" className="text-[10px] text-gray-500 hover:text-[#00d4ff] text-right font-bold uppercase tracking-widest px-2">
            Esqueci minha senha
          </button>
        </div>

        <button 
          type="submit"
          disabled={loading}
          className="mt-2 w-full bg-gradient-to-r from-[#00d4ff] to-[#00a3cc] text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-[#00d4ff]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="animate-spin" size={20} /> : "Entrar"}
          {!loading && <ArrowRight size={18} />}
        </button>
      </form>

      <div className="flex items-center gap-4 py-2">
        <div className="flex-1 h-px bg-white/5" />
        <span className="text-[10px] font-black text-gray-600 uppercase">ou</span>
        <div className="flex-1 h-px bg-white/5" />
      </div>

      <div className="flex flex-col gap-3">
        <button 
          onClick={handleGoogleLogin}
          type="button"
          className="w-full bg-white text-gray-900 py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 hover:bg-gray-100 transition-all shadow-sm"
        >
          <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
          Entrar com Google
        </button>
        
        <button 
          type="button"
          className="w-full bg-black text-white py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-3 border border-white/10 hover:bg-black/80 transition-all shadow-sm"
        >
          <img src="https://www.apple.com/favicon.ico" className="w-5 h-5 invert" alt="Apple" />
          Entrar com Apple
        </button>
      </div>

      <button 
        onClick={onToggle}
        className="text-sm text-gray-500 hover:text-[#00d4ff] transition-colors"
      >
        Não tenho conta → <span className="font-bold">Criar conta</span>
      </button>
    </div>
  );
}
