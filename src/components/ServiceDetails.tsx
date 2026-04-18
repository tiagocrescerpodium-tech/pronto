import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Hammer, MapPin, Clock, Calendar, Shield, Star, Wallet, CheckCircle2, AlertCircle, Loader2, ExternalLink, Navigation, Check, Camera, QrCode, X, LifeBuoy, Send } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { toast } from 'sonner';

const STATUS_MAP: Record<string, { label: string, color: string, icon: any }> = {
  'pending_payment': { label: 'Pagamento Pendente', color: 'text-yellow-500 bg-yellow-500/10', icon: Wallet },
  'paid': { label: 'Aguardando Profissional', color: 'text-blue-500 bg-blue-500/10', icon: Clock },
  'accepted': { label: 'Profissional em Caminho', color: 'text-purple-500 bg-purple-500/10', icon: Navigation },
  'check_in': { label: 'Profissional no Local', color: 'text-orange-500 bg-orange-500/10', icon: MapPin },
  'pending_completion': { label: 'Serviço em Finalização', color: 'text-indigo-500 bg-indigo-500/10', icon: CheckCircle2 },
  'completed': { label: 'Serviço Concluído', color: 'text-green-500 bg-green-500/10', icon: CheckCircle2 }
};

export default function ServiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [showPixQR, setShowPixQR] = useState(false);
  const [pixCode, setPixCode] = useState<string | null>(null);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');
  const [isSubmittingSupport, setIsSubmittingSupport] = useState(false);
  
  // Video Review State
  const [isRecording, setIsRecording] = useState(false);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoURL, setVideoURL] = useState<string | null>(null);
  const [recordTime, setRecordTime] = useState(0);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      const chunks: BlobPart[] = [];
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/mp4' });
        setVideoBlob(blob);
        setVideoURL(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordTime(0);
      
      const timer = setInterval(() => {
        setRecordTime(prev => {
          if (prev >= 15) {
            stopRecording();
            clearInterval(timer);
            return 15;
          }
          return prev + 1;
        });
      }, 1000);

    } catch (e) {
      toast.error("Erro ao acessar a câmera. Verifique as permissões.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handlePixRequest = async () => {
     setPaying(true);
     try {
        const response = await fetch('/api/mercadopago/create-preference', {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({
              title: `Serviço Pronto (PIX): ${service.category}`,
              price: (service.price * 1.1).toFixed(2),
              serviceId: service.id
           })
        });
        const data = await response.json();
        if (data.init_point) {
           // Redirect to real checkout for PIX too
           window.location.href = data.init_point;
        }
     } catch (e) {
        toast.error("Erro ao gerar link de pagamento.");
     } finally {
        setPaying(false);
     }
  };

  useEffect(() => {
    if (!id) return;

    const unsubscribe = onSnapshot(doc(db, 'services', id), (docSnap) => {
      if (docSnap.exists()) {
        setService({ id: docSnap.id, ...docSnap.data() });
      }
      setLoading(false);
    }, (error) => {
      console.error("Error listening to service:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [id]);

  const handleConfirmCompletion = async () => {
    if (!videoURL) {
      toast.error("Por favor, grave o vídeo de avaliação para liberar o pagamento.");
      return;
    }

    setCompleting(true);
    try {
      const serviceRef = doc(db, 'services', id!);
      const profRef = doc(db, 'users', service.professionalId);
      
      // Update service status
      await updateDoc(serviceRef, {
        status: 'completed',
        reviewVideo: videoURL, // In real app, upload blob to Storage
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Simulation: Update professional balance (In real app, use Cloud Functions)
      const profSnap = await getDoc(profRef);
      if (profSnap.exists()) {
        const currentBalance = profSnap.data().balance || 0;
        const currentLocked = profSnap.data().lockedBalance || 0;
        const currentXP = profSnap.data().prontoXP || 0;

        await updateDoc(profRef, {
          balance: currentBalance + Number(service.price),
          lockedBalance: Math.max(0, currentLocked - Number(service.price)),
          prontoXP: currentXP + 50 // Loyalty XP boost
        });
      }

      toast.success("Serviço concluído! Saldo liberado ao profissional.");
    } catch (error) {
      toast.error("Erro ao confirmar conclusão.");
      console.error(error);
    } finally {
      setCompleting(false);
    }
  };

  const handlePayment = async () => {
    setPaying(true);
    try {
      const response = await fetch('/api/mercadopago/create-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Serviço Pronto: ${service.category}`,
          price: (service.price * 1.1).toFixed(2),
          serviceId: service.id
        })
      });

      const data = await response.json();
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        throw new Error("Falha ao gerar link de pagamento.");
      }
    } catch (error) {
      toast.error("Erro ao processar pagamento.");
    } finally {
      setPaying(false);
    }
  };

  const openInMaps = () => {
    const address = service.location || 'Brasil';
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
    window.open(url, '_blank');
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportMessage) return;
    setIsSubmittingSupport(true);
    try {
      const response = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: service.clientId,
          serviceId: service.id,
          subject: `Disputa/Ajuda: ${service.category}`,
          message: supportMessage
        })
      });
      const data = await response.json();
      if (data.success) {
        toast.success("Ticket de suporte criado! Nossa equipe entrará em contato em breve.");
        setIsSupportOpen(false);
        setSupportMessage('');
      } else {
        throw new Error(data.error);
      }
    } catch (e) {
      toast.error("Erro ao enviar pedido de suporte.");
    } finally {
      setIsSubmittingSupport(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle size={48} className="text-gray-300 mb-4" />
        <h2 className="text-xl font-bold text-gray-900">Serviço não encontrado</h2>
        <button 
          onClick={() => navigate(-1)}
          className="mt-6 text-primary font-bold flex items-center gap-2"
        >
          <ArrowLeft size={18} /> Voltar
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <header className="bg-white px-6 pt-12 pb-6 flex items-center justify-between sticky top-0 z-10 border-b border-gray-100">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-50 rounded-full transition-colors">
          <ArrowLeft size={24} className="text-gray-900" />
        </button>
        <h1 className="font-bold text-lg text-gray-900">Detalhes do Serviço</h1>
        <div className="w-10" /> {/* Spacer */}
      </header>

      <div className="p-6 flex flex-col gap-6 max-w-2xl mx-auto w-full">
        {/* Status Card */}
        <div className="flex flex-col gap-4">
          <section className="bg-white p-6 rounded-[32px] shadow-sm border border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center", STATUS_MAP[service.status]?.color)}>
                {React.createElement(STATUS_MAP[service.status]?.icon || AlertCircle, { size: 24 })}
              </div>
              <div>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status Atual</p>
                <h3 className={cn("font-black text-lg uppercase tracking-tighter", STATUS_MAP[service.status]?.color.split(' ')[0])}>
                  {STATUS_MAP[service.status]?.label || 'Desconhecido'}
                </h3>
              </div>
            </div>
            <div className="text-right">
               <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">ID</p>
               <p className="text-xs font-mono text-gray-500">#{service.id.slice(0, 8)}</p>
            </div>
          </section>

          {service.status === 'accepted' && (
            <motion.button 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={openInMaps}
              className="bg-primary text-white py-4 rounded-[24px] font-bold text-sm uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
            >
              <Navigation size={18} />
              Ver Rota no Mapa
            </motion.button>
          )}

          {service.status === 'pending_completion' && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-indigo-50 border-2 border-indigo-200 p-6 rounded-[32px] flex flex-col gap-3"
            >
               <div className="flex items-center gap-2 text-indigo-700">
                  <AlertCircle size={20} />
                  <p className="font-black uppercase tracking-tighter italic">Notificação Crítica</p>
               </div>
               <p className="text-sm text-indigo-900 leading-tight">
                  O profissional marcou este serviço como finalizado. **Confirme a conclusão** para liberar o pagamento ou **abra uma disputa** se houver irregularidades.
               </p>
               <div className="flex gap-2 mt-2">
                  <button className="flex-1 bg-white border border-indigo-200 text-indigo-700 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 transition-all">Abrir Disputa</button>
               </div>
            </motion.div>
          )}
        </div>

        {/* Categories & Summary */}
        <section className="bg-white p-8 rounded-[40px] shadow-sm border border-gray-100 flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-[24px] flex items-center justify-center">
              <Hammer size={32} />
            </div>
            <div className="flex-1">
              <h2 className="text-2xl font-black text-gray-900 leading-tight">{service.category}</h2>
              <div className="flex items-center gap-2 mt-1">
                <Shield size={14} className="text-blue-500" />
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">Serviço Verificado</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="bg-gray-50 p-4 rounded-3xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                  <Calendar size={10} /> Data inicial
                </p>
                <p className="font-bold text-gray-900 text-sm">
                  {service.createdAt ? format(service.createdAt.toDate(), "dd MMM yyyy", { locale: ptBR }) : '-'}
                </p>
             </div>
             <div className="bg-gray-50 p-4 rounded-3xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1 flex items-center gap-1">
                  <Clock size={10} /> Duração
                </p>
                <p className="font-bold text-gray-900 text-sm">2h 30min</p>
             </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2">Descrição do problema</p>
            <div className="bg-gray-50 p-5 rounded-[24px] border border-gray-100">
               <p className="text-gray-600 text-sm leading-relaxed">
                  {service.description || 'Nenhuma descrição detalhada fornecida.'}
               </p>
            </div>
            <button 
              onClick={() => setIsSupportOpen(true)}
              className="mt-2 w-full bg-white border border-red-100 text-red-500 py-4 rounded-3xl font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-50 transition-all shadow-sm"
            >
              <LifeBuoy size={16} />
              Chamar Suporte / Abrir Disputa
            </button>
          </div>

          {(service.status === 'pending_completion' || service.status === 'completed') && service.completionPhoto && (
             <div className="flex flex-col gap-2">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2 flex items-center gap-1">
                   <Camera size={10} className="text-primary" /> Prova de Conclusão (Enviada pelo profissional)
                </p>
                <div className="rounded-3xl overflow-hidden border border-gray-200">
                   <img 
                      src={service.completionPhoto} 
                      className="w-full h-48 object-cover" 
                      onClick={() => window.open(service.completionPhoto)}
                   />
                </div>
             </div>
          )}
        </section>

        {/* Professional */}
        <section className="flex flex-col gap-4">
           <h3 className="font-bold text-lg text-gray-900 px-2">Profissional</h3>
           <div className="bg-white p-6 rounded-[32px] shadow-sm border border-gray-100 flex items-center gap-4">
              <div className="w-16 h-16 rounded-[20px] bg-gray-100 overflow-hidden">
                 <img 
                    src={`https://picsum.photos/seed/worker1/200/200`} 
                    alt="Profissional"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                 />
              </div>
              <div className="flex-1">
                 <h4 className="font-bold text-gray-900">Ricardo Silva</h4>
                 <div className="flex items-center gap-1 text-yellow-500 mt-0.5">
                    <Star size={14} fill="currentColor" />
                    <span className="text-xs font-black">4.9</span>
                    <span className="text-[10px] text-gray-400 font-bold ml-1 tracking-tight">(124 avaliações)</span>
                 </div>
              </div>
              <button className="p-3 bg-gray-50 text-primary rounded-2xl hover:bg-primary/10 transition-colors">
                 <Shield size={20} />
              </button>
           </div>
        </section>

        {/* Payment Summary */}
        <section className="bg-primary p-8 rounded-[40px] text-white shadow-xl shadow-primary/20 relative overflow-hidden">
           <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
           <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                 <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                    <Wallet size={20} />
                 </div>
                 <h3 className="font-bold text-lg uppercase tracking-tight">Resumo Financeiro</h3>
              </div>
              
              <div className="flex flex-col gap-3">
                 <div className="flex justify-between items-center text-sm font-medium text-white/70">
                    <span>Mão de obra</span>
                    <span>R$ {service.price}</span>
                 </div>
                 <div className="flex justify-between items-center text-sm font-medium text-white/70">
                    <span>Taxa PRONTO (10%)</span>
                    <span>R$ {(service.price * 0.1).toFixed(2)}</span>
                 </div>
                 <div className="h-px bg-white/10 my-1" />
                 <div className="flex justify-between items-center">
                    <span className="font-bold text-lg">Total pago</span>
                    <span className="text-2xl font-black">R$ {(service.price * 1.1).toFixed(2)}</span>
                 </div>
              </div>

              {service.paymentStatus === 'paid' ? (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2 bg-white/10 p-3 rounded-2xl">
                     <CheckCircle2 size={16} className="text-[#00d4ff]" />
                     <p className="text-[10px] font-bold uppercase tracking-widest">
                        Pagamento em Escrow: R$ {(service.price * 1.1).toFixed(2)}
                     </p>
                  </div>

                  {service.status === 'pending_completion' && (
                    <div className="flex flex-col gap-6">
                      <div className="bg-white/5 rounded-3xl p-6 border border-white/10 flex flex-col items-center gap-4">
                        <div className="w-full text-center">
                           <p className="text-[10px] font-black uppercase tracking-widest text-[#00d4ff] mb-2">🎬 Vídeo Avaliação (Máx 15s)</p>
                           <p className="text-xs text-white/50 mb-4">Grave um vídeo curto confirmando a entrega do serviço.</p>
                        </div>
                        
                        {videoURL ? (
                          <div className="relative w-full rounded-2xl overflow-hidden aspect-video bg-black/40">
                             <video src={videoURL} controls className="w-full h-full object-cover" />
                             <button 
                                onClick={() => setVideoURL(null)}
                                className="absolute top-2 right-2 bg-black/60 p-2 rounded-full hover:bg-black transition-all"
                             >
                                <X size={16} />
                             </button>
                          </div>
                        ) : (
                          <button 
                            onClick={isRecording ? stopRecording : startRecording}
                            className={cn(
                              "w-20 h-20 rounded-full flex items-center justify-center border-4 transition-all relative",
                              isRecording ? "border-red-500 scale-110 shadow-lg shadow-red-500/20" : "border-white/20 hover:border-[#00d4ff]"
                            )}
                          >
                            {isRecording ? (
                              <>
                                <div className="w-8 h-8 bg-red-500 rounded-sm animate-pulse" />
                                <div className="absolute -bottom-8 text-[10px] font-mono text-red-500">{recordTime}s / 15s</div>
                              </>
                            ) : (
                              <Camera size={32} className="text-white/40" />
                            )}
                          </button>
                        )}
                      </div>

                      <button 
                        onClick={handleConfirmCompletion}
                        disabled={completing || !videoURL}
                        className="w-full bg-[#00d4ff] text-black py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:scale-100"
                      >
                        {completing ? <Loader2 className="animate-spin" size={20} /> : (
                          <>
                            Liberar Pagamento
                            <Check size={18} />
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {service.status === 'completed' && (
                    <div className="bg-green-500/20 p-4 rounded-2xl flex items-center gap-3 border border-green-500/30">
                       <CheckCircle2 size={24} className="text-green-500" />
                       <div className="text-left">
                          <p className="text-sm font-black text-green-500 uppercase italic leading-none mb-1">Finalizado</p>
                          <p className="text-[10px] text-green-500/60 font-medium">Dinheiro liberado ao profissional.</p>
                       </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {showPixQR && pixCode ? (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="bg-white rounded-3xl p-6 flex flex-col items-center gap-4 border border-white/20"
                    >
                       <div className="bg-gray-100 p-4 rounded-2xl">
                          <QrCode size={160} className="text-black" />
                       </div>
                       <div className="w-full">
                          <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 text-center">Código PIX (Copia e Cola)</p>
                          <button 
                             onClick={() => {
                                navigator.clipboard.writeText(pixCode);
                                toast.success("Código PIX copiado!");
                             }}
                             className="w-full bg-gray-100 text-gray-800 py-3 px-4 rounded-xl text-[10px] font-mono break-all text-left overflow-hidden h-10 flex items-center border border-gray-200"
                          >
                             {pixCode}
                          </button>
                       </div>
                       <button 
                         onClick={() => setShowPixQR(false)}
                         className="text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-600 transition-all"
                       >
                          Voltar para opções
                       </button>
                    </motion.div>
                  ) : (
                    <div className="flex flex-col gap-3">
                       <button 
                        onClick={handlePayment}
                        disabled={paying}
                        className="w-full bg-white text-primary py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-gray-50 transition-all cursor-pointer relative z-50"
                      >
                        {paying ? <Loader2 className="animate-spin" size={20} /> : (
                          <>
                            Pagar com Mercado Pago
                            <ExternalLink size={18} />
                          </>
                        )}
                      </button>

                      <button 
                        onClick={handlePixRequest}
                        disabled={paying}
                        className="w-full bg-[#00d4ff]/10 text-[#00d4ff] border border-[#00d4ff]/30 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg hover:bg-[#00d4ff]/20 transition-all cursor-pointer relative z-50"
                      >
                        {paying ? <Loader2 className="animate-spin" size={20} /> : (
                          <>
                            Pagar com PIX
                            <QrCode size={18} />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
           </div>
        </section>

      </div>

      {/* Support Modal */}
      <AnimatePresence>
        {isSupportOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-6"
          >
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="bg-white w-full max-w-md p-8 rounded-t-[40px] sm:rounded-[40px] shadow-2xl"
            >
               <div className="flex justify-between items-center mb-6">
                  <div className="flex items-center gap-3">
                     <div className="w-12 h-12 bg-red-50 text-red-500 rounded-2xl flex items-center justify-center">
                        <LifeBuoy size={24} />
                     </div>
                     <div>
                        <h3 className="text-xl font-black uppercase italic tracking-tighter">Central de <span className="text-red-500">Ajuda</span></h3>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Atendimento 24h</p>
                     </div>
                  </div>
                  <button onClick={() => setIsSupportOpen(false)} className="p-2 bg-gray-100 rounded-full text-gray-400 hover:text-gray-600">
                     <X size={20} />
                  </button>
               </div>

               <form onSubmit={handleSubmitSupport} className="flex flex-col gap-6">
                  <div className="space-y-2 text-left">
                     <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-2 italic">Descreva o ocorrido ou sua dúvida</p>
                     <textarea 
                        required
                        className="w-full bg-gray-50 border border-gray-100 rounded-3xl py-4 px-6 outline-none focus:ring-2 focus:ring-red-100 transition-all resize-none text-sm leading-relaxed"
                        rows={5}
                        placeholder="Ex: O profissional não apareceu, houve um problema na execução, ou tenho dúvidas sobre o pagamento..."
                        value={supportMessage}
                        onChange={(e) => setSupportMessage(e.target.value)}
                     />
                  </div>

                  <button 
                    type="submit"
                    disabled={isSubmittingSupport}
                    className="w-full bg-red-500 text-white py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl shadow-red-500/20 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {isSubmittingSupport ? <Loader2 className="animate-spin" size={24} /> : (
                      <>
                        Enviar Solicitação
                        <Send size={18} />
                      </>
                    )}
                  </button>
                  <p className="text-[10px] text-gray-400 text-center px-4">
                    Nossa equipe de segurança irá analisar o seu caso e responder em até 15 minutos via e-mail e push.
                  </p>
               </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
