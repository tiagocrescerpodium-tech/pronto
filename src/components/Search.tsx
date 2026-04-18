import React, { useState, useEffect } from 'react';
import { Search as SearchIcon, MapPin, Star, Filter, Loader2, Shield, Clock } from 'lucide-react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function Search() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [immediateOnly, setImmediateOnly] = useState(false);

  useEffect(() => {
    if (categoryParam) {
      setSearchTerm(categoryParam);
      fetchProfessionals(categoryParam);
    } else {
      fetchProfessionals();
    }
  }, [categoryParam, verifiedOnly, immediateOnly]);

  const fetchProfessionals = async (term: string = '') => {
    setIsSearching(true);
    try {
      let q = query(collection(db, 'professionals'), limit(20));
      
      const snapshot = await getDocs(q);
      let list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      if (term) {
        const lowerTerm = term.toLowerCase();
        list = list.filter((p: any) => 
          p.name?.toLowerCase().includes(lowerTerm) || 
          p.categories?.some((c: string) => c.toLowerCase().includes(lowerTerm)) ||
          p.location?.address?.toLowerCase().includes(lowerTerm)
        );
      }

      if (verifiedOnly) {
        list = list.filter((p: any) => p.isVerified);
      }

      if (immediateOnly) {
        list = list.filter((p: any) => p.isAvailable);
      }
      
      setResults(list);
    } catch (error) {
      console.error("Error searching professionals:", error);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProfessionals(searchTerm);
  };

  return (
    <div className="flex flex-col gap-6 p-6 pb-24 max-w-2xl mx-auto w-full min-h-screen bg-gray-50">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-gray-900">Buscar profissionais</h1>
        <p className="text-sm text-gray-500">Encontre o melhor talento perto de você</p>
      </header>

      <form onSubmit={handleSearch} className="relative">
        <input 
          type="text"
          placeholder="Nome, categoria ou localização..."
          className="w-full bg-white border border-gray-100 rounded-2xl py-4 pl-12 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <button type="submit" className="hidden">Buscar</button>
      </form>

      <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar items-center">
        <button 
          onClick={() => { setVerifiedOnly(!verifiedOnly); }}
          className={cn(
            "whitespace-nowrap px-4 py-2 rounded-full border text-xs font-bold transition-all shadow-sm flex items-center gap-1.5",
            verifiedOnly ? "bg-primary text-white border-primary" : "bg-white border-gray-100 text-gray-600"
          )}
        >
          <Shield size={12} fill={verifiedOnly ? "white" : "none"} />
          Profissional Verificado
        </button>
        <button 
          onClick={() => { setImmediateOnly(!immediateOnly); }}
          className={cn(
            "whitespace-nowrap px-4 py-2 rounded-full border text-xs font-bold transition-all shadow-sm flex items-center gap-1.5",
            immediateOnly ? "bg-orange-500 text-white border-orange-500" : "bg-white border-gray-100 text-gray-600"
          )}
        >
          <Clock size={12} />
          Disponibilidade Imediata
        </button>
        <div className="w-px h-6 bg-gray-200 shrink-0 mx-1" />
        {['Eletricista', 'Encanador', 'Designer', 'Limpeza'].map((filter) => (
          <button 
            key={filter}
            onClick={() => setSearchTerm(filter)}
            className="whitespace-nowrap px-4 py-2 rounded-full bg-white border border-gray-100 text-xs font-bold text-gray-600 hover:border-primary/30 transition-all shadow-sm"
          >
            {filter}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4">
        {isSearching ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : results.length > 0 ? (
          results.map((p, i) => (
            <motion.div 
              key={p.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => navigate(`/professional/${p.id}`)}
              className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex gap-4 items-center cursor-pointer active:scale-95 transition-all"
            >
              <div className="w-20 h-20 rounded-2xl bg-gray-100 overflow-hidden shrink-0">
                <img 
                  src={p.userId ? `https://picsum.photos/seed/${p.userId}/200/200` : `https://picsum.photos/seed/prof${i}/200/200`} 
                  alt={p.name || 'Profissional'} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-gray-900 truncate">{p.name || 'Profissional'}</h3>
                  <div className="flex items-center gap-0.5 text-yellow-500 shrink-0">
                    <Star size={14} fill="currentColor" />
                    <span className="text-xs font-bold">{p.rating || 'New'}</span>
                  </div>
                </div>
                <p className="text-xs text-gray-500 truncate mb-2">{p.categories?.join(', ') || 'Várias categorias'}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[10px] text-gray-400 font-medium">
                    <MapPin size={10} />
                    <span className="truncate">{p.location?.address || 'Próximo a você'}</span>
                  </div>
                  <span className="text-xs font-black text-primary">A {(1 + Math.random() * 5).toFixed(1)} km</span>
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-400">Nenhum profissional encontrado.</p>
          </div>
        )}
      </div>
    </div>
  );
}
