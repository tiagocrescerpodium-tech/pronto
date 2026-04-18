import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { doc, updateDoc, setDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import { Hammer, Briefcase, MapPin, DollarSign, FileText, CheckCircle2, ArrowRight, Loader2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const CATEGORIES = [
  'Domésticos',
  'Automotivos',
  'Emergência',
  'Digitais',
  'Beleza',
  'Outros'
];

export default function BecomeProfessional() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    specialty: '',
    category: 'Domésticos',
    location: '',
    priceRange: '',
    description: '',
    experience: 'Iniciante'
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      // Update User Role and create Professional document
      const professionalData = {
        userId: user.uid,
        name: profile.name,
        photoURL: profile.photoURL,
        email: user.email,
        ...formData,
        rating: 5.0,
        reviewsCount: 0,
        isVerified: false,
        createdAt: new Date()
      };

      await setDoc(doc(db, 'professionals', user.uid), professionalData);
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'professional',
        professionalId: user.uid
      });

      toast.success("Perfil profissional criado com sucesso!");
      navigate('/profile');
    } catch (error) {
       toast.error("Erro ao criar perfil profissional.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 pb-24">
      <div className="max-w-md mx-auto flex flex-col gap-8 pt-12">
        <div className="flex flex-col gap-2">
           <div className="w-16 h-16 bg-[#00d4ff]/20 text-[#00d4ff] rounded-3xl flex items-center justify-center mb-2">
              <Star size={32} fill="currentColor" />
           </div>
           <h1 className="text-3xl font-black uppercase tracking-tighter italic">Seja um <span className="text-[#00d4ff]">Parceiro</span></h1>
           <p className="text-gray-500 text-sm">Transforme suas habilidades em renda extra com o PRONTO.</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
           <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2">Especialidade / Título</label>
              <div className="relative">
                 <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                 <input 
                    type="text"
                    required
                    placeholder="Ex: Encanador Hidráulico, Web Designer..."
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all"
                    value={formData.specialty}
                    onChange={(e) => setFormData({...formData, specialty: e.target.value})}
                 />
              </div>
           </div>

           <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2">Categoria Principal</label>
              <div className="relative">
                 <Hammer className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                 <select 
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all appearance-none"
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                 >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                 </select>
              </div>
           </div>

           <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2">Localização de Atendimento</label>
              <div className="relative">
                 <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                 <input 
                    type="text"
                    required
                    placeholder="Ex: São Paulo, SP ou Remoto"
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all"
                    value={formData.location}
                    onChange={(e) => setFormData({...formData, location: e.target.value})}
                 />
              </div>
           </div>

           <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2">Preço Médio (R$)</label>
              <div className="relative">
                 <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                 <input 
                    type="text"
                    required
                    placeholder="Ex: 150.00 por serviço"
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all"
                    value={formData.priceRange}
                    onChange={(e) => setFormData({...formData, priceRange: e.target.value})}
                 />
              </div>
           </div>

           <div className="space-y-1">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2">Descrição dos Serviços</label>
              <div className="relative">
                 <FileText className="absolute left-4 top-4 text-gray-500" size={18} />
                 <textarea 
                    required
                    rows={4}
                    placeholder="Descreva o que você faz, suas ferramentas e diferenciais..."
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#00d4ff]/20 transition-all resize-none"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                 />
              </div>
           </div>

           <button 
              type="submit"
              disabled={loading}
              className="mt-4 w-full bg-gradient-to-r from-[#00d4ff] to-[#00a3cc] text-black py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl shadow-[#00d4ff]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
           >
              {loading ? <Loader2 className="animate-spin" size={24} /> : (
                <>
                  Concluir Cadastro
                  <ArrowRight size={20} />
                </>
              )}
           </button>
        </form>

        <div className="mt-8 flex flex-col gap-4">
           {[
             'Receba pagamentos garantidos via Escrow',
             'Apareça para centenas de clientes próximos',
             'Gerencie sua agenda direto no app',
             'Suporte priorizado para parceiros'
           ].map((item, i) => (
             <div key={i} className="flex items-center gap-3 text-gray-400">
                <CheckCircle2 size={16} className="text-[#00d4ff]" />
                <span className="text-xs font-medium">{item}</span>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
}
