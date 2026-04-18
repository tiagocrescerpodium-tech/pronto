import React, { useState, useRef, useEffect } from 'react';
import { Search, MapPin, Camera, Zap, Shield, Star, Hammer, Car, Zap as Flash, Monitor, Scissors, BookOpen, Loader2, X, History, Clock, Wallet } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { analyzeProblem, AIServiceRecommendation } from '../services/aiService';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/AuthContext';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

const CATEGORIES = [
  { id: 'domesticos', name: 'Domésticos', icon: Hammer, color: 'bg-blue-100 text-blue-600' },
  { id: 'automotivos', name: 'Automotivos', icon: Car, color: 'bg-orange-100 text-orange-600' },
  { id: 'emergencia', name: 'Emergência', icon: Flash, color: 'bg-red-100 text-red-600' },
  { id: 'digitais', name: 'Digitais', icon: Monitor, color: 'bg-purple-100 text-purple-600' },
  { id: 'beleza', name: 'Beleza', icon: Scissors, color: 'bg-pink-100 text-pink-600' },
  { id: 'outros', name: 'Outros', icon: BookOpen, color: 'bg-gray-100 text-gray-600' },
];

export default function Home() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [problemDescription, setProblemDescription] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [recommendation, setRecommendation] = useState<AIServiceRecommendation | null>(null);
  const [recentServices, setRecentServices] = useState<any[]>([]);
  const [nearbyProfessionals, setNearbyProfessionals] = useState<any[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchNearbyProfessionals();
    if (user) {
      fetchRecentServices();
    }
  }, [user]);

  const fetchNearbyProfessionals = async () => {
    try {
      const q = query(collection(db, 'professionals'), limit(5));
      const snapshot = await getDocs(q);
      setNearbyProfessionals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error fetching nearby:", error);
    }
  };

  const fetchRecentServices = async () => {
    try {
      const q = query(
        collection(db, 'services'),
        where('clientId', '==', user?.uid),
        orderBy('createdAt', 'desc'),
        limit(5)
      );
      const snapshot = await getDocs(q);
      const services = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRecentServices(services);
    } catch (error) {
      console.error("Error fetching services:", error);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Imagem muito grande. Limite de 2MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!problemDescription.trim() && !selectedImage) return;
    setIsAnalyzing(true);
    const result = await analyzeProblem(problemDescription, selectedImage || undefined);
    setRecommendation(result);
    setIsAnalyzing(false);
  };

  return (
    <div className="flex flex-col gap-8 pb-20">
      {/* Header / Hero */}
      <section className="bg-primary pt-12 pb-24 px-6 rounded-b-[40px] text-white overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl" />
        
        <div className="relative z-10 flex flex-col gap-6 max-w-2xl mx-auto">
          <div className="flex justify-between items-center">
            <div className="flex-1">
              <p className="text-white/80 text-sm font-medium">Localização atual</p>
              <div className="flex items-center gap-1 font-semibold">
                <MapPin size={16} />
                <span>Divinópolis, MG</span>
              </div>
            </div>
            
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/wallet')}
              className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl flex items-center gap-3 border border-white/10 hover:bg-white/20 transition-all"
            >
               <div className="text-right">
                  <p className="text-[8px] font-black uppercase tracking-widest text-white/60 leading-none mb-1">Meu Saldo</p>
                  <p className="text-sm font-black leading-none italic italic">R$ {profile?.balance?.toFixed(2) || '0,00'}</p>
               </div>
               <div className="w-8 h-8 bg-white text-primary rounded-xl flex items-center justify-center shadow-lg shadow-black/10">
                  <Wallet size={16} />
               </div>
            </motion.button>
          </div>

          <h1 className="text-3xl font-bold leading-tight">
            Qualquer problema,<br />
            <span className="text-white/90">agora mesmo.</span>
          </h1>

          <div className="relative">
            <textarea
              placeholder="Descreva seu problema... (ex: Torneira vazando)"
              className="w-full bg-white text-gray-900 rounded-3xl p-4 pr-12 shadow-xl focus:outline-none focus:ring-4 focus:ring-white/20 min-h-[100px] resize-none"
              value={problemDescription}
              onChange={(e) => setProblemDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleAnalyze();
                }
              }}
            />
            
            <input 
              type="file" 
              accept="image/*" 
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleImageChange}
            />

            <button 
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "absolute bottom-4 right-4 p-2 rounded-xl shadow-lg hover:scale-110 active:scale-95 transition-all",
                selectedImage ? "bg-green-500 text-white" : "bg-primary text-white"
              )}
            >
              <Camera size={20} />
            </button>

            <button 
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="absolute top-4 right-4 text-gray-400 hover:text-primary transition-colors disabled:opacity-50"
            >
               {isAnalyzing ? <Loader2 className="animate-spin" size={20} /> : <Search size={20} />}
            </button>

            {selectedImage && (
              <div className="absolute -bottom-16 left-0 flex items-center gap-2 bg-white/20 backdrop-blur-md p-2 rounded-2xl border border-white/20">
                <img src={selectedImage} className="w-10 h-10 rounded-lg object-cover" />
                <button onClick={() => setSelectedImage(null)} className="p-1 hover:bg-black/20 rounded-full">
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* AI Recommendation Modal */}
      <AnimatePresence>
        {recommendation && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
          >
            <motion.div 
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="bg-white rounded-[32px] w-full max-w-lg p-8 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16" />
              <button 
                onClick={() => setRecommendation(null)}
                className="absolute top-6 right-6 p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X size={20} />
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-primary/10 text-primary rounded-2xl">
                  <Zap size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Análise concluída</h3>
                  <p className="text-sm text-gray-500">Nossa IA identificou a melhor solução</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-4 rounded-2xl">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-gray-400 mb-1">Categoria</p>
                    <p className="font-bold text-gray-900">{recommendation.category}</p>
                  </div>
                  <div className={cn(
                    "p-4 rounded-2xl",
                    recommendation.urgency === 'high' ? "bg-red-50 text-red-700" :
                    recommendation.urgency === 'medium' ? "bg-orange-50 text-orange-700" : "bg-green-50 text-green-700"
                  )}>
                    <p className="text-[10px] uppercase tracking-wider font-bold opacity-60 mb-1">Urgência</p>
                    <p className="font-bold">{recommendation.urgency === 'high' ? 'Alta' : recommendation.urgency === 'medium' ? 'Média' : 'Baixa'}</p>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold text-gray-400 mb-1">Explicação</p>
                  <p className="text-gray-700 leading-relaxed text-sm">{recommendation.explanation}</p>
                </div>

                <div className="flex items-center justify-between bg-primary/5 p-4 rounded-2xl border border-primary/10">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-primary mb-1">Preço estimado</p>
                    <p className="text-xl font-black text-primary">{recommendation.estimatedPrice}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider font-bold text-gray-400 mb-1">Contratar</p>
                    <p className="font-bold text-gray-900">{recommendation.professionalType}</p>
                  </div>
                </div>

                <button 
                  onClick={() => navigate(`/search?category=${recommendation.category}`)}
                  className="w-full bg-primary text-white py-4 rounded-2xl font-bold shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  Buscar profissionais agora
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="px-6 -mt-12 max-w-2xl mx-auto w-full flex flex-col gap-8">
        
        {/* Quick Actions */}
        <section className="grid grid-cols-2 gap-4">
          <motion.button 
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex flex-col gap-2 items-start"
          >
            <div className="p-2 bg-red-50 text-red-500 rounded-xl">
              <Zap size={24} />
            </div>
            <div className="text-left">
              <p className="font-bold text-gray-900 leading-none">Modo Urgente</p>
              <p className="text-xs text-gray-500 mt-1">Solução em <br/>até 2 horas</p>
            </div>
          </motion.button>

          <motion.button 
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.98 }}
            className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex flex-col gap-2 items-start"
          >
            <div className="p-2 bg-green-50 text-green-500 rounded-xl">
              <Shield size={24} />
            </div>
            <div className="text-left">
              <p className="font-bold text-gray-900 leading-none">PRONTO Verificado</p>
              <p className="text-xs text-gray-500 mt-1">Profissionais <br/>com seguro</p>
            </div>
          </motion.button>
        </section>

        {/* Categories */}
        <section className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-lg text-gray-900">Categorias</h2>
            <button className="text-primary text-sm font-semibold">Ver todas</button>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {CATEGORIES.map((cat) => (
              <motion.button
                key={cat.id}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate(`/search?category=${cat.name}`)}
                className="flex flex-col items-center gap-2 group"
              >
                <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center transition-all group-hover:shadow-lg", cat.color)}>
                  <cat.icon size={28} />
                </div>
                <span className="text-xs font-medium text-gray-600">{cat.name}</span>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Recent Services */}
        {recentServices.length > 0 && (
          <section className="flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg text-gray-900">Serviços recentes</h2>
              <History size={18} className="text-gray-400" />
            </div>
            <div className="flex overflow-x-auto gap-4 pb-2 no-scrollbar">
              {recentServices.map((service) => (
                <div 
                  key={service.id} 
                  onClick={() => navigate(`/services/${service.id}`)}
                  className="min-w-[240px] bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex flex-col gap-3 cursor-pointer active:scale-95 transition-all"
                >
                  <div className="flex justify-between items-start">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                      {CATEGORIES.find(c => c.name === service.category)?.icon ? React.createElement(CATEGORIES.find(c => c.name === service.category)!.icon, { size: 20 }) : <Hammer size={20} />}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      {service.createdAt ? format(service.createdAt.toDate(), "dd MMM", { locale: ptBR }) : '-'}
                    </span>
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">{service.category}</p>
                    <p className="text-xs text-gray-500">Ricardo Silva</p>
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-xs font-black text-primary">R$ {service.price}</span>
                    <div className="flex items-center gap-1 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                      <Clock size={10} />
                      Concluído
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Nearby Professionals */}
        <section className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-lg text-gray-900">Profissionais próximos</h2>
            <button className="text-primary text-sm font-semibold">Ver no mapa</button>
          </div>
          
          <div className="flex flex-col gap-4">
            {nearbyProfessionals.length > 0 ? (
              nearbyProfessionals.map((p, i) => (
                <motion.div 
                  key={p.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  onClick={() => navigate(`/professional/${p.id}`)}
                  className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex gap-4 items-center cursor-pointer active:scale-95 transition-all"
                >
                  <div className="w-16 h-16 rounded-2xl bg-gray-200 overflow-hidden relative">
                    <img 
                      src={p.photoURL || `https://picsum.photos/seed/worker${i}/200/200`} 
                      alt={p.name} 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute bottom-1 right-1 bg-green-500 w-3 h-3 rounded-full border-2 border-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h3 className="font-bold text-gray-900">{p.name}</h3>
                      <div className="flex items-center gap-0.5 text-yellow-500">
                        <Star size={14} fill="currentColor" />
                        <span className="text-sm font-bold">{p.rating?.toFixed(1) || '5.0'}</span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-500">{p.specialty || 'Profissional parceiro'}</p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs font-medium bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">A {(1 + Math.random() * 2).toFixed(1)} km</span>
                      <span className="text-xs font-bold text-primary">{p.priceRange || 'Preço sob consulta'}</span>
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
                <div className="text-center py-8 text-gray-400">Nenhum profissional por perto.</div>
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
