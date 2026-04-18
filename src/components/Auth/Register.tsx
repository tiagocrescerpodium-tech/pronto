import React, { useState } from 'react';
import { useAuth } from '../../lib/AuthContext';
import { motion } from 'motion/react';
import { User, Mail, Lock, Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

interface RegisterProps {
  onToggle: () => void;
}

export default function Register({ onToggle }: RegisterProps) {
  const { register } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};
    const nameParts = formData.name.trim().split(/\s+/);
    
    if (nameParts.length < 2) {
      newErrors.name = 'Informe nome e sobrenome (mín. 2 palavras)';
    } else if (/[^a-zA-Záàâãéèêíïóôõöúçñ\s]/i.test(formData.name)) {
      newErrors.name = 'Nome não deve conter números ou caracteres especiais';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Informe um e-mail válido';
    }

    if (formData.password.length < 8) {
      newErrors.password = 'Mínimo 8 caracteres';
    } else if (!/[A-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      newErrors.password = 'Deve conter pelo menos 1 letra maiúscula e 1 número';
    }

    if (formData.confirmPassword !== formData.password) {
      newErrors.confirmPassword = 'As senhas não coincidem';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      await register(formData.email, formData.password, formData.name);
      toast.success("Conta criada com sucesso!");
    } catch (error: any) {
      toast.error(error.message || "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-sm mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-black text-[#00d4ff] tracking-tighter uppercase italic">Pronto</h2>
        <p className="text-gray-400 text-sm mt-2">Crie sua conta para começar</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input 
              type="text"
              placeholder="Nome completo"
              className={cn(
                "w-full bg-[#1a1a1a] border rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 transition-all text-white",
                errors.name ? "border-red-500/50 focus:ring-red-500/20" : "border-white/5 focus:ring-[#00d4ff]/20"
              )}
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
            />
          </div>
          {errors.name && <span className="text-[10px] text-red-500 font-bold ml-2 uppercase tracking-tight">{errors.name}</span>}
        </div>

        <div className="flex flex-col gap-1">
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input 
              type="email"
              placeholder="Email"
              className={cn(
                "w-full bg-[#1a1a1a] border rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 transition-all text-white",
                errors.email ? "border-red-500/50 focus:ring-red-500/20" : "border-white/5 focus:ring-[#00d4ff]/20"
              )}
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
            />
          </div>
          {errors.email && <span className="text-[10px] text-red-500 font-bold ml-2 uppercase tracking-tight">{errors.email}</span>}
        </div>

        <div className="flex flex-col gap-1">
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input 
              type="password"
              placeholder="Senha"
              className={cn(
                "w-full bg-[#1a1a1a] border rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 transition-all text-white",
                errors.password ? "border-red-500/50 focus:ring-red-500/20" : "border-white/5 focus:ring-[#00d4ff]/20"
              )}
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
          </div>
          {errors.password && <span className="text-[10px] text-red-500 font-bold ml-2 uppercase tracking-tight">{errors.password}</span>}
        </div>

        <div className="flex flex-col gap-1">
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
            <input 
              type="password"
              placeholder="Confirmar senha"
              className={cn(
                "w-full bg-[#1a1a1a] border rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 transition-all text-white",
                errors.confirmPassword ? "border-red-500/50 focus:ring-red-500/20" : "border-white/5 focus:ring-[#00d4ff]/20"
              )}
              value={formData.confirmPassword}
              onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
            />
          </div>
          {errors.confirmPassword && <span className="text-[10px] text-red-500 font-bold ml-2 uppercase tracking-tight">{errors.confirmPassword}</span>}
        </div>

        <button 
          type="submit"
          disabled={loading}
          className="mt-4 w-full bg-gradient-to-r from-[#00d4ff] to-[#00a3cc] text-white py-4 rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-[#00d4ff]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="animate-spin" size={20} /> : "Criar conta"}
          {!loading && <ArrowRight size={18} />}
        </button>
      </form>

      <button 
        onClick={onToggle}
        className="text-sm text-gray-500 hover:text-[#00d4ff] transition-colors"
      >
        Já tenho conta → <span className="font-bold">Fazer login</span>
      </button>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
