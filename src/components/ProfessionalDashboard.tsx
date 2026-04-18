import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Hammer, Clock, MapPin, CheckCircle2, User as UserIcon, AlertCircle, Loader2, Navigation, Check, Camera, X, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function ProfessionalDashboard() {
  const { user, profile } = useAuth();
  const [activeServices, setActiveServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [completionPhoto, setCompletionPhoto] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showNewServiceBanner, setShowNewServiceBanner] = useState(false);
  const [prevCount, setPrevCount] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      const q = query(
        collection(db, 'services'),
        where('professionalId', '==', user.uid)
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const filtered = list.filter((s: any) => 
            s.status !== 'completed' && s.status !== 'rejected'
        );
        
        if (prevCount !== null && filtered.length > prevCount) {
           setShowNewServiceBanner(true);
           // Auto hide banner after 10s
           setTimeout(() => setShowNewServiceBanner(false), 10000);
        }
        
        setPrevCount(filtered.length);
        setActiveServices(filtered);
        setLoading(false);
      });

      return () => unsubscribe();
    }
  }, [user, prevCount]);

  const handleFinishRequest = async (serviceId: string) => {
    if (!completionPhoto) {
      toast.error("Você precisa anexar uma foto do serviço concluído.");
      return;
    }

    setIsUploading(true);
    try {
      await updateDoc(doc(db, 'services', serviceId), {
        status: 'pending_completion',
        completionPhoto: completionPhoto,
        updatedAt: serverTimestamp(),
        pending_completionAt: serverTimestamp()
      });
      toast.success("Solicitação de conclusão enviada ao cliente!");
      setCompletionPhoto(null);
    } catch (error) {
      toast.error("Erro ao finalizar serviço.");
    } finally {
      setIsUploading(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setCompletionPhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const updateStatus = async (serviceId: string, newStatus: string) => {
    try {
      let extraData = {};
      
      if (newStatus === 'check_in') {
        const coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => resolve({ lat: -20.14, lng: -44.89 }) // Fallback Divinópolis
          );
        });
        extraData = { checkInLocation: coords };
      }

      await updateDoc(doc(db, 'services', serviceId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
        [`${newStatus}At`]: serverTimestamp(),
        ...extraData
      });
      toast.success("Status atualizado!");
    } catch (error) {
      toast.error("Erro ao atualizar status.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="text-[#00d4ff] animate-spin" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-6 pb-24">
      <AnimatePresence>
        {showNewServiceBanner && (
           <motion.div 
             initial={{ opacity: 0, y: -20, scale: 0.95 }}
             animate={{ opacity: 1, y: 0, scale: 1 }}
             exit={{ opacity: 0, scale: 0.95 }}
             className="fixed top-6 left-6 right-6 z-[100] bg-[#00d4ff] text-black px-6 py-4 rounded-[28px] shadow-2xl shadow-[#00d4ff]/20 flex items-center justify-between border border-white/20"
           >
              <div className="flex items-center gap-3">
                 <div className="bg-black/10 p-2 rounded-xl">
                    <AlertCircle size={20} />
                 </div>
                 <div>
                    <p className="text-[10px] font-black uppercase tracking-widest leading-none mb-1">Novo Alerta</p>
                    <p className="text-sm font-black italic">Você tem uma nova solicitação!</p>
                 </div>
              </div>
              <div className="flex items-center gap-2">
                 <button 
                   onClick={() => setShowNewServiceBanner(false)}
                   className="bg-black text-[#00d4ff] px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-black/80 transition-all"
                 >
                    Ver Detalhes
                 </button>
                 <button 
                   onClick={() => setShowNewServiceBanner(false)}
                   className="p-1 hover:bg-black/10 rounded-full transition-all text-black/40"
                 >
                    <X size={18} />
                 </button>
              </div>
           </motion.div>
        )}
      </AnimatePresence>

      <header className="flex flex-col gap-2 pt-12 mb-8">
         <h1 className="text-3xl font-black uppercase tracking-tighter italic">Painel do <span className="text-[#00d4ff]">Profissional</span></h1>
         <p className="text-gray-500 text-sm">Gerencie suas solicitações e atendimentos ativos.</p>
      </header>

      <div className="flex flex-col gap-6">
         {activeServices.length > 0 ? (
           activeServices.map((service) => (
             <div key={service.id} className="bg-white/5 border border-white/5 rounded-[32px] p-6 flex flex-col gap-6">
                <div className="flex justify-between items-start">
                   <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-[#00d4ff]/10 text-[#00d4ff] rounded-2xl flex items-center justify-center">
                         <Hammer size={24} />
                      </div>
                      <div>
                         <h3 className="font-bold text-lg leading-none mb-1">{service.category}</h3>
                         <div className="flex flex-col gap-1">
                            <p className="text-[10px] font-black uppercase tracking-widest text-[#00d4ff] flex items-center gap-1">
                               <UserIcon size={10} />
                               {service.clientName || 'Cliente'}
                            </p>
                            {service.scheduledDate && (
                               <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1">
                                  <Clock size={10} />
                                  {format(new Date(service.scheduledDate + 'T00:00:00'), "dd/MM")} às {service.scheduledTime}
                               </p>
                            )}
                         </div>
                      </div>
                   </div>
                   <div className="text-right">
                      <p className="font-black text-[#00d4ff]">R$ {service.price}</p>
                      <span className={cn(
                        "text-[8px] font-black uppercase tracking-tighter px-2 py-0.5 rounded-full mt-1 inline-block",
                        service.paymentStatus === 'paid' ? "bg-green-500/20 text-green-500" : "bg-yellow-500/20 text-yellow-500"
                      )}>
                        {service.paymentStatus === 'paid' ? 'Pago (Escrow)' : 'Pagamento Pendente'}
                      </span>
                   </div>
                </div>

                <div className="bg-[#121212] p-4 rounded-2xl border border-white/5 text-left">
                   <p className="text-xs text-gray-400 leading-relaxed">
                      {service.description}
                   </p>
                </div>

                <div className="flex flex-col gap-3">
                   {service.status === 'pending_payment' && (
                      <div className="flex items-center gap-2 text-yellow-500 bg-yellow-500/10 p-4 rounded-2xl border border-yellow-500/20">
                         <Clock size={18} />
                         <p className="text-xs font-bold uppercase tracking-widest italic">Aguardando pagamento do cliente</p>
                      </div>
                   )}

                   {service.status === 'paid' && (
                      <button 
                         onClick={() => updateStatus(service.id, 'accepted')}
                         className="w-full bg-[#00d4ff] text-black py-4 rounded-3xl font-black uppercase tracking-widest shadow-lg shadow-[#00d4ff]/20 flex items-center justify-center gap-2"
                      >
                         Aceitar e Iniciar Deslocamento
                         <Navigation size={18} />
                      </button>
                   )}

                   {service.status === 'accepted' && (
                      <button 
                         onClick={() => updateStatus(service.id, 'check_in')}
                         className="w-full bg-green-600 text-white py-4 rounded-3xl font-black uppercase tracking-widest shadow-lg shadow-green-600/20 flex items-center justify-center gap-2"
                      >
                         Confirmar Chegada no Local
                         <MapPin size={18} />
                      </button>
                   )}

                   {service.status === 'check_in' && (
                      <div className="flex flex-col gap-4">
                         <div className="flex items-center gap-2 text-[#00d4ff] bg-[#00d4ff]/10 p-4 rounded-2xl border border-[#00d4ff]/20">
                            <Check size={18} />
                            <p className="text-xs font-bold uppercase tracking-widest text-left">Você está no local - Em serviço</p>
                         </div>

                         <div className="flex flex-col gap-3 p-4 bg-white/5 rounded-2xl border border-white/10 text-left">
                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 underline mb-2">Prova de Conclusão (Obrigatório)</p>
                            
                            {completionPhoto ? (
                               <div className="relative group">
                                  <img src={completionPhoto} className="w-full h-32 object-cover rounded-xl" />
                                  <button onClick={() => setCompletionPhoto(null)} className="absolute top-2 right-2 bg-black/60 p-1 rounded-full"><X size={14}/></button>
                               </div>
                            ) : (
                               <label className="w-full h-32 border border-dashed border-white/20 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 transition-all">
                                  <Camera size={24} className="text-gray-600 mb-1" />
                                  <span className="text-[10px] uppercase font-bold text-gray-600">Tirar Foto do Serviço</span>
                                  <input type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
                               </label>
                            )}
                         </div>

                         <button 
                            onClick={() => handleFinishRequest(service.id)}
                            disabled={isUploading}
                            className="w-full bg-white text-black py-4 rounded-3xl font-black uppercase tracking-widest shadow-lg flex items-center justify-center gap-2 active:scale-95 transition-all font-bold"
                         >
                            {isUploading ? <Loader2 className="animate-spin" size={18} /> : (
                               <>
                                 Encerrar e Solicitar Liberação
                                 <CheckCircle2 size={18} />
                               </>
                            )}
                         </button>
                      </div>
                   )}

                   {service.status === 'pending_completion' && (
                      <div className="flex items-center gap-2 text-gray-400 bg-white/5 p-4 rounded-2xl border border-white/10">
                         <Loader2 className="animate-spin" size={18} />
                         <p className="text-xs font-bold uppercase tracking-widest italic">Aguardando confirmação do cliente...</p>
                      </div>
                   )}
                </div>
             </div>
           ))
         ) : (
           <div className="py-24 text-center bg-white/5 rounded-[40px] border border-dashed border-white/10">
              <Hammer size={48} className="mx-auto text-white/10 mb-4" />
              <h3 className="text-gray-500 font-bold">Nenhum serviço ativo no momento.</h3>
           </div>
         )}
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
