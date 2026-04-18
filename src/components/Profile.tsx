import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { doc, updateDoc, collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { LogOut, Save, User as UserIcon, Calendar, Hammer, Clock, Star, ChevronRight, Edit3, Shield, Mail, Phone, MapPin, LifeBuoy, Send, CheckCircle, X, ExternalLink, Car, Zap, Monitor, Scissors, BookOpen, CreditCard, Plus, Trash2, ChevronDown, ChevronUp, Camera, Briefcase, ArrowRight, Loader2 } from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { Link, useNavigate } from 'react-router-dom';

const CATEGORY_MAP: Record<string, any> = {
  'Domésticos': Hammer,
  'Automotivos': Car,
  'Emergência': Zap,
  'Digitais': Monitor,
  'Beleza': Scissors,
  'Pintura': Scissors, // Fallback
  'Limpeza': Hammer, // Fallback
  'Outros': BookOpen
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: "easeOut"
    }
  }
};

export default function Profile() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [addressError, setAddressError] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [cardToRemove, setCardToRemove] = useState<string | null>(null);
  const [isAddingCard, setIsAddingCard] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setPhotoURL(profile.photoURL || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCards(profile.paymentMethods || []);
    }
  }, [profile]);

  useEffect(() => {
    if (user) {
      fetchHistory();
    }
  }, [user]);

  const fetchHistory = async () => {
    try {
      const q = query(
        collection(db, 'services'),
        where('clientId', '==', user?.uid),
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error("Error fetching history:", error);
    }
  };

  const validateAddress = (value: string) => {
    if (value.length > 0 && value.length < 10) {
      setAddressError('Endereço muito curto');
    } else if (value.length > 0 && !value.includes(',')) {
      setAddressError('Use vírgula para separar os detalhes (Rua, Número)');
    } else {
      setAddressError('');
    }
  };

  const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setAddress(value);
    validateAddress(value);
  };

  const handleSave = async () => {
    if (!user) return;
    if (addressError) {
      toast.error("Por favor, corrija o endereço antes de salvar.");
      return;
    }
    setIsSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name,
        photoURL,
        phone,
        address,
        paymentMethods: cards,
        updatedAt: new Date()
      });
      setIsEditing(false);
      toast.success("Perfil atualizado!");
    } catch (error) {
      toast.error("Erro ao salvar perfil.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoURL(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const addCard = async () => {
    // In a production app, we would use Mercado Pago JS SDK for PCI compliance
    // Here we simulate the tokenization for the demo
    setIsAddingCard(true);
    try {
      // 1. Simulate frontend tokenization
      const mockToken = "tok_" + Math.random().toString(36).substr(2, 12);
      
      // 2. Send token to backend to save in MP Customer
      const response = await fetch('/api/mercadopago/save-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: mockToken,
          email: user?.email,
          userId: user?.uid
        })
      });

      const data = await response.json();
      if (data.success) {
        toast.success("Cartão salvo com sucesso!", {
          description: "Segurança garantida pelo Mercado Pago.",
        });
        // Cards subcollection will trigger update if we had a listener, 
        // for now let's just refresh local state or assume it's there
        setCards(prev => [...prev, { id: data.cardId, last4: '4242', brand: 'Visa', expiry: '12/29' }]);
      } else {
        throw new Error(data.error);
      }
    } catch (e) {
      toast.error("Falha ao salvar cartão.");
    } finally {
      setIsAddingCard(false);
    }
  };

  const confirmRemoveCard = async () => {
    if (!cardToRemove) return;
    
    try {
      const updatedCards = cards.filter(c => c.id !== cardToRemove);
      setCards(updatedCards);
      if (!isEditing) {
         await updateDoc(doc(db, 'users', user!.uid), { paymentMethods: updatedCards });
      }
      toast.success("Cartão removido.");
    } catch (e) {
      toast.error("Erro ao remover cartão.");
    } finally {
      setCardToRemove(null);
    }
  };

  const handleRateService = (serviceId: string) => {
    toast.info("Abrindo avaliação para o serviço...");
    navigate(`/services/${serviceId}`);
  };

  const handleVerifyEmail = async () => {
    if (!user) return;
    setIsVerifyingEmail(true);
    try {
      await sendEmailVerification(user);
      toast.success("Email de verificação enviado!");
    } catch (error) {
      toast.error("Erro ao enviar verificação. Tente novamente mais tarde.");
    } finally {
      setIsVerifyingEmail(false);
    }
  };

  if (!user) return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
      <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center text-primary mb-6">
        <UserIcon size={40} />
      </div>
      <h2 className="text-xl font-bold">Faça login para continuar</h2>
      <p className="text-gray-500 mt-2">Você precisa estar logado para acessar seu perfil.</p>
      <Link to="/" className="mt-8 bg-primary text-white px-8 py-3 rounded-2xl font-bold">Voltar para Início</Link>
    </div>
  );

  return (
    <div className="flex flex-col gap-8 pb-24 min-h-screen bg-gray-50">
      {/* Header Profile */}
      <section className="bg-white px-6 pt-12 pb-8 rounded-b-[40px] shadow-sm border-b border-gray-100 relative">
        <div className="flex flex-col items-center text-center">
          <div className="relative group">
            <div className="w-24 h-24 rounded-full border-4 border-gray-50 shadow-lg overflow-hidden relative">
              <img 
                src={photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`} 
                alt="Profile" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <AnimatePresence>
                {isEditing && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center"
                  >
                    <Edit3 className="text-white" size={24} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {!isEditing && (
              <button 
                onClick={() => setIsEditing(true)}
                className="absolute bottom-0 right-0 bg-primary text-white p-2 rounded-full shadow-lg border-2 border-white"
              >
                <Edit3 size={14} />
              </button>
            )}
          </div>

          <div className="mt-4 w-full max-w-sm">
            {isEditing ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1 items-start">
                  <label className="text-[10px] uppercase font-bold text-gray-400 px-2">Nome Completo</label>
                  <input 
                    type="text" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 outline-none focus:ring-2 focus:ring-primary/20 font-bold"
                    placeholder="Seu nome"
                  />
                </div>
                {/* ... other fields ... */}
                <div className="flex flex-col gap-1 items-start">
                  <label className="text-[10px] uppercase font-bold text-gray-400 px-2">URL da Foto</label>
                  <div className="flex gap-2 w-full">
                    <input 
                      type="text" 
                      value={photoURL} 
                      onChange={(e) => setPhotoURL(e.target.value)}
                      className="flex-1 bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 outline-none focus:ring-2 focus:ring-primary/20 text-xs"
                      placeholder="URL da foto"
                    />
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-gray-100 p-2 rounded-xl text-gray-500 hover:bg-gray-200 transition-colors"
                    >
                      <Camera size={18} />
                    </button>
                    <input 
                      type="file" 
                      className="hidden" 
                      ref={fileInputRef} 
                      accept="image/*" 
                      onChange={handleImageUpload} 
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1 items-start">
                  <label className="text-[10px] uppercase font-bold text-gray-400 px-2">Telefone</label>
                  <input 
                    type="text" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-gray-50 rounded-xl px-4 py-2 border border-gray-200 outline-none focus:ring-2 focus:ring-primary/20 text-sm"
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div className="flex flex-col gap-1 items-start w-full">
                  <label className="text-[10px] uppercase font-bold text-gray-400 px-2">Endereço</label>
                  <div className="relative w-full">
                    <input 
                      type="text" 
                      value={address} 
                      onChange={handleAddressChange}
                      className={cn(
                        "w-full bg-gray-50 rounded-xl pl-4 pr-10 py-2 border outline-none focus:ring-2 transition-all font-medium text-sm",
                        addressError ? "border-red-300 focus:ring-red-100" : "border-gray-200 focus:ring-primary/20"
                      )}
                      placeholder="Rua, Número, Bairro, Cidade"
                    />
                    {address && (
                      <button 
                        onClick={() => {
                          setAddress('');
                          setAddressError('');
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  {addressError && (
                    <motion.p 
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-[10px] text-red-500 font-bold px-2 mt-0.5"
                    >
                      {addressError}
                    </motion.p>
                  )}
                </div>
                <div className="flex gap-2 mt-2">
                  <button 
                    onClick={() => setIsEditing(false)}
                    className="flex-1 text-sm font-bold text-gray-500 py-3 rounded-xl hover:bg-gray-100"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleSave}
                    disabled={isSaving}
                    className="flex-1 bg-primary text-white text-sm font-bold py-3 rounded-xl shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                  >
                    {isSaving ? <Clock className="animate-spin" size={16} /> : <Save size={16} />}
                    Salvar
                  </button>
                </div>
              </div>
            ) : (
              <motion.div 
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="space-y-4"
              >
                <motion.div variants={itemVariants}>
                  <h2 className="text-xl font-bold text-gray-900">{name || 'Usuário'}</h2>
                  <div className="flex items-center justify-center gap-2 mt-1">
                    <p className="text-sm text-gray-500">{user.email}</p>
                    {user.emailVerified ? (
                      <CheckCircle size={14} className="text-green-500" />
                    ) : (
                      <button 
                        onClick={handleVerifyEmail}
                        disabled={isVerifyingEmail}
                        className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1"
                      >
                        {isVerifyingEmail ? 'Enviando...' : 'Verificar e-mail'}
                      </button>
                    )}
                  </div>
                </motion.div>

                <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  <div className="bg-gray-50/50 p-4 rounded-3xl flex flex-col gap-1 border border-gray-100/50">
                    <span className="text-[9px] font-bold text-gray-400 uppercase flex items-center gap-1">
                      <Phone size={10} /> Telefone
                    </span>
                    <span className="text-sm font-bold text-gray-800">{phone || 'Não informado'}</span>
                  </div>
                  <div className="bg-gray-50/50 p-4 rounded-3xl flex flex-col gap-1 border border-gray-100/50">
                    <span className="text-[9px] font-bold text-gray-400 uppercase flex items-center gap-1">
                      <MapPin size={10} /> Endereço
                    </span>
                    <span className="text-sm font-bold text-gray-800 truncate">{address || 'Não informado'}</span>
                  </div>
                </motion.div>

                <motion.div 
                  variants={itemVariants} 
                  className="flex gap-4 justify-center"
                >
                  <motion.div 
                    whileHover={{ y: -5 }}
                    className="bg-white px-6 py-4 rounded-3xl flex flex-col border border-gray-100 shadow-sm relative overflow-hidden group min-w-[120px]"
                  >
                    <div className="absolute inset-0 bg-primary/5 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-1 relative flex items-center gap-1">
                      <Briefcase size={10} /> Serviços
                    </span>
                    <span className="font-black text-gray-900 text-2xl leading-none relative">{history.length}</span>
                  </motion.div>
                  <motion.div 
                    whileHover={{ y: -5 }}
                    className="bg-white px-6 py-4 rounded-3xl flex flex-col border border-gray-100 shadow-sm relative overflow-hidden group min-w-[120px]"
                  >
                    <div className="absolute inset-0 bg-primary/5 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-1 relative flex items-center gap-1">
                      <Star size={10} className="text-yellow-500" fill="currentColor" /> Nota
                    </span>
                    <span className="font-black text-gray-900 text-2xl leading-none relative">{profile?.rating || '5.0'}</span>
                  </motion.div>
                </motion.div>
              </motion.div>
            )}
          </div>
        </div>

        <button 
          onClick={() => logout()}
          className="absolute top-12 right-6 p-2 text-gray-400 hover:text-red-500 transition-colors"
        >
          <LogOut size={20} />
        </button>
      </section>

      {/* Become Professional Banner */}
      {profile?.role !== 'professional' ? (
        <section className="px-6">
           <Link 
            to="/become-professional"
            className="w-full bg-gradient-to-r from-gray-900 to-black p-6 rounded-[32px] border border-white/5 flex items-center justify-between group overflow-hidden relative"
           >
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#00d4ff]/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-[#00d4ff]/20 transition-all" />
              <div className="relative z-10">
                 <h4 className="text-white font-black uppercase tracking-tighter text-lg leading-tight italic">Ganhe dinheiro <br/> com o <span className="text-[#00d4ff]">PRONTO</span></h4>
                 <p className="text-gray-400 text-[10px] font-bold mt-2 uppercase tracking-widest flex items-center gap-1">
                    <Briefcase size={12} className="text-[#00d4ff]" />
                    Seja um profissional parceiro
                 </p>
              </div>
              <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center text-white group-hover:bg-[#00d4ff] group-hover:text-black transition-all">
                 <ArrowRight size={24} />
              </div>
           </Link>
        </section>
      ) : (
        <section className="px-6">
           <Link 
            to="/dashboard"
            className="w-full bg-gradient-to-r from-[#00d4ff] to-[#00a3cc] p-6 rounded-[32px] flex items-center justify-between group shadow-xl shadow-[#00d4ff]/20"
           >
              <div className="flex flex-col gap-1">
                 <h4 className="text-black font-black uppercase tracking-tighter text-lg leading-tight italic">Painel do <br/> Profissional</h4>
                 <p className="text-black/60 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                    <Clock size={12} />
                    Gerenciar Atendimentos
                 </p>
              </div>
              <div className="w-12 h-12 bg-black/10 rounded-2xl flex items-center justify-center text-black">
                 <Hammer size={24} />
              </div>
           </Link>
        </section>
      )}

      {/* History Section */}
      <section className="px-6 flex flex-col gap-4">
        <div className="flex justify-between items-center px-2">
          <h3 className="font-bold text-lg text-gray-900">Histórico de Serviços</h3>
          <Calendar size={20} className="text-gray-300" />
        </div>

        {history.length > 0 ? (
          <div className="flex flex-col gap-3">
            {history.map((service) => {
              const Icon = CATEGORY_MAP[service.category] || Hammer;
              const hasRating = service.rating > 0;
              
              return (
                <div key={service.id} className="bg-white p-5 rounded-[28px] shadow-sm border border-gray-100 flex flex-col gap-4 group hover:border-primary/20 transition-all">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-4 items-center">
                      <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                        <Icon size={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-gray-900 text-sm">{service.category}</h4>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                           <Calendar size={10} className="text-gray-400" />
                           <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                            {service.createdAt ? format(service.createdAt.toDate(), "dd 'de' MMMM", { locale: ptBR }) : '-'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-gray-900 text-base mb-1 tracking-tighter">
                        <span className="text-gray-400 text-[10px] font-bold mr-1">R$</span>
                        {service.price}
                      </p>
                      <div className="flex items-center justify-end gap-1 text-[8px] font-black text-green-600 bg-green-50 px-2 py-0.5 rounded-full uppercase tracking-tighter">
                        <CheckCircle size={8} />
                        Concluído
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2">
                    <Link 
                      to={`/services/${service.id}`}
                      className="flex-1 py-3 rounded-xl border border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-all flex items-center justify-center gap-2"
                    >
                      Detalhes
                      <ExternalLink size={12} />
                    </Link>
                    {!hasRating && service.status === 'completed' && (
                      <button 
                        onClick={() => handleRateService(service.id)}
                        className="flex-1 py-3 rounded-xl bg-yellow-400 text-black text-[10px] font-black uppercase tracking-widest hover:bg-yellow-500 transition-all flex items-center justify-center gap-2"
                      >
                        Avaliar Serviço
                        <Star size={12} fill="currentColor" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white p-12 rounded-[32px] border border-dashed border-gray-200 text-center">
             <Clock size={40} className="mx-auto text-gray-200 mb-4" />
             <p className="text-gray-400 text-sm font-medium">Nenhum serviço contratado ainda.</p>
          </div>
        )}
      </section>

      <section className="px-6 pb-4 flex flex-col gap-4">
        {/* Payment Methods */}
        <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-gray-900 flex items-center gap-2">
              <CreditCard size={18} className="text-primary" />
              Métodos de Pagamento
            </h3>
            <button 
              onClick={addCard}
              disabled={isAddingCard}
              className="px-4 py-2 bg-primary/10 text-primary rounded-full hover:bg-primary/20 transition-all font-bold text-xs flex items-center gap-1 disabled:opacity-50"
            >
              {isAddingCard ? (
                <Loader2 className="animate-spin" size={14} />
              ) : (
                <Plus size={14} />
              )}
              {isAddingCard ? 'Processando' : 'Novo Card'}
            </button>
          </div>

          <div className="space-y-3">
            {cards.length > 0 ? (
              <>
                <div className="flex flex-col gap-3">
                  {cards.map((card) => (
                    <div key={card.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100 group">
                      <div className="flex items-center gap-3">
                        <div className="bg-white p-2 rounded-lg border border-gray-200">
                          <CreditCard size={20} className="text-gray-400" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-gray-900 uppercase">Visa •••• {card.last4}</p>
                          <p className="text-[10px] text-gray-400 uppercase font-black">Expira em {card.expiry}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setCardToRemove(card.id)}
                        className="p-2 text-gray-300 hover:text-red-500 transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 mt-2">
                   <p className="text-[10px] text-primary font-bold uppercase tracking-widest text-center mb-2">Checkout Inteligente Ativo</p>
                   <Link 
                     to="/search" 
                     className="w-full bg-primary text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-primary/90 transition-all"
                   >
                     Ir para pagamento real
                     <ArrowRight size={14} />
                   </Link>
                </div>
              </>
            ) : (
              <p className="text-center py-4 text-gray-400 text-xs font-medium italic">Nenhum cartão salvo.</p>
            )}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 flex flex-col gap-4">
          <h3 className="font-bold text-gray-900 flex items-center gap-2">
            <LifeBuoy size={18} className="text-primary" />
            FAQ - Dúvidas Frequentes
          </h3>
          
          <div className="space-y-2">
            {[
              { id: 'q1', q: 'Como funcionam os pagamentos?', a: 'Todos os pagamentos são processados via Escrow Seguro. O profissional só recebe após você confirmar a conclusão do serviço.' },
              { id: 'q2', q: 'Os profissionais são verificados?', a: 'Sim! Todos os nossos parceiros passam por uma rigorosa verificação de antecedentes e competências.' },
              { id: 'q3', q: 'Como cancelar um serviço?', a: 'Você pode cancelar qualquer serviço antes do profissional se deslocar. Após isso, taxas podem ser aplicadas.' },
              { id: 'q4', q: 'O que fazer em caso de disputa?', a: 'Caso o serviço não saia como esperado, acione o suporte imediatamente pelo botão "Chamar Suporte".' }
            ].map((item) => (
              <div key={item.id} className="border-b border-gray-50 last:border-0">
                <button 
                  onClick={() => setOpenFaq(openFaq === item.id ? null : item.id)}
                  className="w-full flex items-center justify-between py-4 text-left group"
                >
                  <span className="text-sm font-bold text-gray-700 group-hover:text-primary transition-colors">{item.q}</span>
                  {openFaq === item.id ? <ChevronUp size={16} className="text-primary" /> : <ChevronDown size={16} className="text-gray-300" />}
                </button>
                <AnimatePresence>
                  {openFaq === item.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-4 text-xs text-gray-500 leading-relaxed font-medium">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-[32px] p-2 shadow-sm border border-gray-100">
          <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 rounded-2xl transition-all">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-500">
                <Shield size={20} />
              </div>
              <span className="font-bold text-sm text-gray-700">Segurança e Privacidade</span>
            </div>
            <ChevronRight className="text-gray-300" size={18} />
          </button>
          <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 rounded-2xl transition-all">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-500">
                <Star size={20} />
              </div>
              <span className="font-bold text-sm text-gray-700">Avaliar o App</span>
            </div>
            <ChevronRight className="text-gray-300" size={18} />
          </button>
        </div>

        <button 
          onClick={() => setIsSupportOpen(true)}
          className="w-full bg-white border border-gray-100 p-5 rounded-[28px] shadow-sm flex items-center justify-between group hover:border-primary/50 transition-all"
        >
          <div className="flex items-center gap-3">
             <div className="w-12 h-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center group-hover:rotate-12 transition-transform">
                <LifeBuoy size={24} />
             </div>
             <div className="text-left">
                <p className="font-bold text-gray-900 text-sm">Chamar Suporte</p>
                <p className="text-xs text-gray-500">Dúvidas, reclamações ou SOS</p>
             </div>
          </div>
          <Send className="text-primary opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all" size={20} />
        </button>
      </section>

      {/* Support Modal */}
      <AnimatePresence>
        {isSupportOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSupportOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-sm rounded-[32px] p-8 text-center"
            >
              <div className="w-16 h-16 bg-primary/10 text-primary rounded-3xl flex items-center justify-center mx-auto mb-6">
                <LifeBuoy size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Central de Ajuda</h3>
              <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                Como podemos ajudar hoje? Nossa equipe está disponível 24h para resolver qualquer disputa ou emergência.
              </p>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => {
                    toast.info("Iniciando chat em tempo real...");
                    setIsSupportOpen(false);
                  }}
                  className="w-full bg-primary text-white py-4 rounded-2xl font-bold shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                >
                  <Send size={18} />
                   Abrir Chat com Especialista
                </button>
                <button 
                  onClick={() => setIsSupportOpen(false)}
                  className="w-full border border-gray-100 text-gray-400 py-4 rounded-2xl font-bold text-sm"
                >
                  Agora não
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {cardToRemove && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[32px] p-8 text-center shadow-2xl"
            >
              <div className="w-16 h-16 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Remover Cartão?</h3>
              <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                Tem certeza que deseja remover este método de pagamento? Você precisará adicioná-lo novamente para compras rápidas.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setCardToRemove(null)}
                  className="flex-1 border border-gray-100 text-gray-500 py-4 rounded-2xl font-bold text-sm"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmRemoveCard}
                  className="flex-1 bg-red-500 text-white py-4 rounded-2xl font-bold shadow-lg shadow-red-500/20"
                >
                  Sim, remover
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
