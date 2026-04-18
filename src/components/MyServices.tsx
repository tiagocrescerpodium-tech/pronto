import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  Clock, 
  MapPin, 
  Hammer, 
  ChevronRight, 
  Star, 
  ShieldCheck, 
  Calendar,
  AlertCircle,
  Loader2,
  Filter
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

export default function MyServices() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');

  useEffect(() => {
    if (!user) return;

    // Fetch services where user is either client OR professional
    const q1 = query(
      collection(db, 'services'),
      where('clientId', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );

    const q2 = query(
      collection(db, 'services'),
      where('professionalId', '==', user.uid),
      orderBy('updatedAt', 'desc')
    );

    // Merge listeners for a unified view
    const unsub1 = onSnapshot(q1, (snap) => updateList(snap.docs, 'client'));
    const unsub2 = onSnapshot(q2, (snap) => updateList(snap.docs, 'pro'));

    const allDocs = new Map();
    function updateList(docs: any[], role: string) {
      docs.forEach(doc => allDocs.set(doc.id, { id: doc.id, ...doc.data(), role }));
      const list = Array.from(allDocs.values()).sort((a,b) => b.updatedAt?.toMillis() - a.updatedAt?.toMillis());
      setServices(list);
      setLoading(false);
    }

    return () => {
      unsub1();
      unsub2();
    };
  }, [user]);

  const filteredServices = services.filter(s => {
    if (activeTab === 'active') return s.status !== 'completed' && s.status !== 'rejected';
    return s.status === 'completed' || s.status === 'rejected';
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="text-[#00d4ff] animate-spin" size={40} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 pb-32">
      <header className="flex flex-col gap-2 pt-12 mb-8">
         <h1 className="text-3xl font-black uppercase tracking-tighter italic leading-none">Meus <span className="text-[#00d4ff]">Serviços</span></h1>
         <p className="text-gray-500 text-sm">Cronograma completo das suas solicitações.</p>
      </header>

      {/* Persistent Tabs */}
      <div className="flex bg-white/5 p-1 rounded-2xl mb-8 border border-white/5">
         <button 
           onClick={() => setActiveTab('active')}
           className={cn(
             "flex-1 py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
             activeTab === 'active' ? "bg-white text-black shadow-lg" : "text-gray-500 hover:text-white"
           )}
         >
           Em Andamento ({services.filter(s => s.status !== 'completed').length})
         </button>
         <button 
           onClick={() => setActiveTab('history')}
           className={cn(
             "flex-1 py-3 px-4 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
             activeTab === 'history' ? "bg-white text-black shadow-lg" : "text-gray-500 hover:text-white"
           )}
         >
           Histórico
         </button>
      </div>

      <div className="flex flex-col gap-6">
         {filteredServices.length > 0 ? (
           filteredServices.map((service, i) => (
             <motion.div 
                key={service.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => navigate(`/services/${service.id}`)}
                className="bg-[#121212] border border-white/5 rounded-[32px] overflow-hidden group hover:border-[#00d4ff]/30 transition-all cursor-pointer relative"
             >
                {/* Mechanic Twist: Proximity Badge */}
                {service.role === 'pro' && service.status === 'accepted' && (
                  <div className="absolute top-4 right-4 bg-green-500 w-2 h-2 rounded-full animate-ping" />
                )}

                <div className="p-6">
                   <div className="flex justify-between items-start mb-6">
                      <div className="flex items-center gap-3">
                         <div className="w-12 h-12 bg-[#00d4ff]/10 text-[#00d4ff] rounded-2xl flex items-center justify-center">
                            <Hammer size={24} />
                         </div>
                         <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-[#00d4ff] mb-1">
                              {service.role === 'pro' ? 'Como Prestador' : 'Como Cliente'}
                            </p>
                            <h3 className="font-bold text-lg leading-none">{service.category}</h3>
                         </div>
                      </div>
                      <div className="text-right">
                         <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-1">Valor Total</p>
                         <p className="font-black text-white italic italic">R$ {service.role === 'pro' ? service.price : (service.price * 1.1).toFixed(2)}</p>
                      </div>
                   </div>

                   <div className="grid grid-cols-2 gap-3 mb-6">
                      <div className="bg-white/5 p-3 rounded-2xl border border-white/5 flex items-center gap-2">
                         <Calendar size={14} className="text-[#00d4ff]" />
                         <p className="text-[10px] font-bold uppercase tracking-tight text-gray-400">
                           {service.createdAt ? format(service.createdAt.toDate(), "dd MMM", { locale: ptBR }) : '-'}
                         </p>
                      </div>
                      <div className="bg-white/5 p-3 rounded-2xl border border-white/5 flex items-center gap-2">
                         <Clock size={14} className="text-[#00d4ff]" />
                         <p className="text-[10px] font-bold uppercase tracking-tight text-gray-400">14:30h</p>
                      </div>
                   </div>

                   {/* Mechanic Twist: Visual Progress Bar */}
                   <div className="flex flex-col gap-2">
                      <div className="flex justify-between items-center text-[8px] font-black uppercase tracking-[0.2em]">
                         <span className="text-[#00d4ff]">Progresso</span>
                         <span className="text-gray-500">
                           {service.status === 'pending_payment' ? '0%' : 
                            service.status === 'paid' ? '25%' : 
                            service.status === 'accepted' ? '50%' : 
                            service.status === 'check_in' ? '75%' : 
                            service.status === 'pending_completion' ? '90%' : '100%'}
                         </span>
                      </div>
                      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                         <motion.div 
                           initial={{ width: 0 }}
                           animate={{ width: 
                             service.status === 'pending_payment' ? '10%' : 
                             service.status === 'paid' ? '25%' : 
                             service.status === 'accepted' ? '50%' : 
                             service.status === 'check_in' ? '75%' : 
                             service.status === 'pending_completion' ? '90%' : '100%'
                           }}
                           className="h-full bg-[#00d4ff] rounded-full shadow-[0_0_10px_#00d4ff]"
                         />
                      </div>
                   </div>
                </div>

                <div className="px-6 py-4 bg-white/5 border-t border-white/5 flex justify-between items-center">
                   <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        {service.status === 'pending_payment' ? 'Aguardando Pagamento' :
                         service.status === 'paid' ? 'Profissional escalado' :
                         service.status === 'accepted' ? 'Em deslocamento' :
                         service.status === 'check_in' ? 'No local' :
                         service.status === 'pending_completion' ? 'Aguardando Aprovação' : 'Serviço Finalizado'}
                      </span>
                   </div>
                   <ChevronRight size={16} className="text-gray-600 group-hover:text-[#00d4ff] transition-colors" />
                </div>
             </motion.div>
           ))
         ) : (
            <div className="py-32 text-center bg-white/5 rounded-[48px] border border-dashed border-white/10">
               <AlertCircle size={48} className="text-white/10 mx-auto mb-4" />
               <p className="text-sm font-bold text-gray-500 uppercase tracking-widest">Nenhum serviço pronto por aqui.</p>
               <button 
                 onClick={() => navigate('/')}
                 className="mt-6 text-[#00d4ff] font-black uppercase text-xs tracking-[0.2em]"
               >
                 Começar agora →
               </button>
            </div>
         )}
      </div>
    </div>
  );
}
