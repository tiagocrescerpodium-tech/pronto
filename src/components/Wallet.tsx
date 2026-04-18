import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, getDocs, limit, onSnapshot } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wallet as WalletIcon, 
  TrendingUp, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Clock, 
  ShieldCheck, 
  CreditCard, 
  Zap,
  Info,
  ChevronRight,
  Loader2,
  DollarSign
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';
import { toast } from 'sonner';

export default function Wallet() {
  const { user, profile } = useAuth();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'income' | 'outcome'>('all');

  // Simulated professional metrics if applicable
  const availableBalance = profile?.balance || 0;
  const lockedBalance = profile?.lockedBalance || 0; // Escrow
  const prontoXP = profile?.prontoXP || 0;

  useEffect(() => {
    if (!user) return;

    // In a real app, transactions would be a dedicated collection
    // Here we'll derive from services and maybe a mock transaction list
    const q = query(
      collection(db, 'services'),
      where('clientId', '==', user.uid),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const services = snapshot.docs.map(doc => ({
        id: doc.id,
        type: 'service_payment',
        amount: Number(doc.data().price) * 1.1,
        status: doc.data().paymentStatus,
        date: doc.data().updatedAt?.toDate() || new Date(),
        title: doc.data().category,
        description: `Pagamento para ${doc.data().professionalName || 'Profissional'}`
      }));
      setTransactions(services);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleWithdraw = () => {
    if (availableBalance <= 0) {
      toast.error("Você não possui saldo disponível para saque.");
      return;
    }
    toast.success("Solicitação de saque enviada! Prazo de 24h.");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 className="text-[#00d4ff] animate-spin" size={40} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-32">
      {/* Header / Balance Card */}
      <section className="bg-[#00d4ff] pt-16 pb-32 px-6 rounded-b-[48px] relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/20 rounded-full -mr-20 -mt-20 blur-3xl group-hover:bg-white/30 transition-all duration-700" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-black/10 rounded-full -ml-16 -mb-16 blur-2xl" />
        
        <div className="relative z-10 max-w-2xl mx-auto flex flex-col gap-8">
           <div className="flex justify-between items-center text-black">
              <h1 className="text-2xl font-black uppercase tracking-tighter italic italic">Minha <span className="text-white">Carteira</span></h1>
              <div className="bg-black/10 p-2 rounded-xl backdrop-blur-md">
                 <WalletIcon size={24} />
              </div>
           </div>

           <div className="flex flex-col gap-1 text-black">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-60">Saldo Total Disponível</p>
              <div className="flex items-end gap-2">
                 <span className="text-5xl font-black leading-none italic italic">R$ {availableBalance.toFixed(2)}</span>
                 <TrendingUp size={24} className="mb-1 opacity-60" />
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="bg-black/10 backdrop-blur-md p-4 rounded-3xl border border-black/5 flex flex-col gap-1">
                 <p className="text-[9px] font-bold uppercase tracking-widest text-black/60">Em Garantia (Escrow)</p>
                 <p className="text-lg font-black text-black leading-none">R$ {lockedBalance.toFixed(2)}</p>
              </div>
              <div className="bg-white/10 backdrop-blur-md p-4 rounded-3xl border border-white/10 flex flex-col gap-1 group/xp">
                 <div className="flex justify-between items-center">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-black/60">Pronto XP</p>
                    <Zap size={12} className="text-yellow-400 fill-yellow-400 group-hover/xp:animate-pulse" />
                 </div>
                 <p className="text-lg font-black text-white leading-none">{prontoXP}</p>
              </div>
           </div>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="px-6 -mt-12 max-w-2xl mx-auto w-full flex flex-col gap-4 relative z-50">
         <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleWithdraw}
            className="w-full bg-white text-black py-6 rounded-[32px] font-black uppercase tracking-widest text-sm shadow-2xl flex items-center justify-center gap-2 border-b-4 border-gray-200 transition-all hover:bg-gray-50 cursor-pointer"
         >
            <ArrowUpRight size={24} className="text-red-500" />
            Solicitar Saque de Saldo
         </motion.button>
      </div>

      <main className="px-6 mt-12 max-w-2xl mx-auto w-full flex flex-col gap-8">
         {/* Mechanic Twist: Loyalty Goals */}
         <section className="bg-white/5 border border-white/5 rounded-[40px] p-8 flex flex-col gap-4 relative overflow-hidden">
            <div className="absolute -top-4 -right-4 w-24 h-24 bg-[#00d4ff]/10 rounded-full blur-2xl" />
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-[#00d4ff]/10 text-[#00d4ff] rounded-xl flex items-center justify-center">
                  <Zap size={20} />
               </div>
               <h2 className="font-black uppercase tracking-tighter text-lg leading-tighter italic">Nível de <span className="text-[#00d4ff]">Fidelidade</span></h2>
            </div>
            
            <div className="flex flex-col gap-2">
               <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-[#00d4ff]">Pronto Bronze</span>
                  <span className="text-gray-500">Prata em 250 XP</span>
               </div>
               <div className="h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: '40%' }}
                    className="h-full bg-gradient-to-r from-[#00d4ff] to-blue-600 rounded-full"
                  />
               </div>
               <p className="text-[10px] text-gray-500 mt-1">Conclua mais 2 serviços para ganhar <span className="text-white font-bold">R$ 15,00 em bônus.</span></p>
            </div>
         </section>

         {/* Transactions */}
         <section className="flex flex-col gap-6">
            <div className="flex justify-between items-end px-2">
               <h2 className="font-black uppercase tracking-tighter text-xl italic italic">Histórico</h2>
               <div className="flex border border-white/5 bg-white/5 rounded-full p-1">
                  {(['all', 'income', 'outcome'] as const).map(tab => (
                    <button 
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest transition-all",
                        activeTab === tab ? "bg-white text-black" : "text-gray-500 hover:text-white"
                      )}
                    >
                      {tab === 'all' ? 'Tudo' : tab === 'income' ? 'Entradas' : 'Saídas'}
                    </button>
                  ))}
               </div>
            </div>

            <div className="flex flex-col gap-3">
               {transactions.length > 0 ? (
                 transactions.map((tx, i) => (
                   <motion.div 
                      key={tx.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="bg-[#121212] p-5 rounded-[32px] border border-white/5 flex items-center justify-between group hover:border-[#00d4ff]/30 transition-all"
                   >
                      <div className="flex items-center gap-4">
                         <div className={cn(
                           "w-12 h-12 rounded-2xl flex items-center justify-center",
                           tx.amount > 0 ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"
                         )}>
                            {tx.amount > 0 ? <ArrowDownLeft size={24} /> : <ArrowUpRight size={24} />}
                         </div>
                         <div>
                            <h4 className="font-bold text-sm tracking-tight">{tx.title}</h4>
                            <p className="text-[10px] text-gray-500 font-medium uppercase tracking-widest">{format(tx.date, "dd MMM · HH:mm", { locale: ptBR })}</p>
                         </div>
                      </div>
                      <div className="text-right">
                         <p className={cn(
                           "font-black text-lg italic italic leading-none mb-1",
                           tx.amount > 0 ? "text-white" : "text-gray-400"
                         )}>
                           {tx.amount > 0 ? '+' : ''} R$ {Math.abs(tx.amount).toFixed(2)}
                         </p>
                         <span className={cn(
                           "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full",
                           tx.status === 'paid' ? "bg-green-500/20 text-green-500" : "bg-yellow-500/20 text-yellow-500"
                         )}>
                            {tx.status === 'paid' ? 'Efetivado' : 'Processando'}
                         </span>
                      </div>
                   </motion.div>
                 ))
               ) : (
                 <div className="py-12 text-center text-gray-500 bg-white/5 rounded-[40px] border border-dashed border-white/10">
                    <Info size={32} className="mx-auto mb-4 opacity-20" />
                    <p className="text-xs font-bold uppercase tracking-widest">Nenhuma transação encontrada.</p>
                 </div>
               )}
            </div>
         </section>

         {/* Security Footer */}
         <section className="mt-4 p-8 bg-gradient-to-br from-blue-900/10 to-transparent rounded-[40px] border border-white/5 flex items-center gap-6">
            <div className="w-16 h-16 bg-[#00d4ff]/10 text-[#00d4ff] rounded-2xl flex items-center justify-center shrink-0">
               <ShieldCheck size={32} />
            </div>
            <div>
               <h3 className="font-bold text-sm mb-1 uppercase tracking-tight italic">Protocolo de Segurança PRONTO</h3>
               <p className="text-xs text-gray-500 leading-relaxed">Seus fundos são mantidos em uma subconta protegida pelo Mercado Pago até a confirmação final do serviço.</p>
            </div>
         </section>
      </main>
    </div>
  );
}
