import React, { useState } from 'react';
import { useAuth } from '../../lib/AuthContext';
import { motion } from 'motion/react';
import { Shield, Check, ArrowRight, BookOpen, Clock } from 'lucide-react';
import { toast } from 'sonner';

const TERMS_LIST = [
  { id: 1, title: 'Termos de Uso Gerais', text: 'Entendo que o app atua como intermediador entre clientes e profissionais autônomos.' },
  { id: 2, title: 'Política de Privacidade (LGPD)', text: 'Autorizo o processamento de meus dados conforme a Lei Geral de Proteção de Dados.' },
  { id: 3, title: 'Uso de Localização', text: 'Autorizo o acesso à minha localização GPS para encontrar profissionais próximos.' },
  { id: 4, title: 'Política de Pagamentos', text: 'Estou ciente da taxa de 10% e do sistema de pagamento Seguro.' },
  { id: 5, title: 'Política de Cancelamento', text: 'Entendo as regras de reembolso conforme a antecedência do cancelamento.' },
  { id: 6, title: 'Responsabilidade por Conteúdo', text: 'Comprometo-me a não publicar informações falsas ou ofensivas.' },
  { id: 7, title: 'Uso de Câmera e Microfone', text: 'Autorizo o acesso para envio de imagens do problema e suporte.' },
  { id: 8, title: 'Recebimento de Notificações', text: 'Autorizo o envio de notificações push sobre pedidos e promoções.' },
  { id: 9, title: 'Política Antifraude', text: 'Entendo que o PRONTO monitora comportamento para prevenir fraudes.' },
  { id: 10, title: 'Maioridade Legal', text: 'Declaro que tenho 18 anos ou mais e sou legalmente capaz.' },
  { id: 11, title: 'Resolução de Disputas', text: 'Concordo que o time de suporte analisará e decidirá sobre impasses.' },
  { id: 12, title: 'Atualizações dos Termos', text: 'Estou ciente de que o PRONTO pode atualizar seus termos periodicamente.' },
];

export default function Terms() {
  const { acceptTerms } = useAuth();
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  const toggleItem = (id: number) => {
    if (checkedItems.includes(id)) {
      setCheckedItems(checkedItems.filter(item => item !== id));
    } else {
      setCheckedItems([...checkedItems, id]);
    }
  };

  const acceptAll = () => {
    setCheckedItems(TERMS_LIST.map(t => t.id));
    toast.success("Todos os termos selecionados!");
  };

  const allChecked = checkedItems.length === TERMS_LIST.length;

  const handleContinue = async () => {
    if (!allChecked) return;
    setLoading(true);
    try {
      await acceptTerms();
      toast.success("Termos aceitos com sucesso!");
    } catch (error) {
      toast.error("Erro ao salvar aceite.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] text-white">
      <div className="flex flex-col gap-3 p-8 pt-12 text-center bg-gradient-to-b from-[#00d4ff]/10 to-transparent">
        <div className="w-16 h-16 bg-[#00d4ff]/20 text-[#00d4ff] rounded-3xl flex items-center justify-center mx-auto mb-2 border border-[#00d4ff]/30">
          <Shield size={32} />
        </div>
        <h2 className="text-2xl font-black uppercase tracking-tighter">Antes de começar</h2>
        <p className="text-gray-500 text-sm leading-relaxed px-4">
          Leia e aceite nossos termos para continuar usando o PRONTO com segurança.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-6 pb-24">
        <div className="flex justify-between items-center mb-6 px-2">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Termos Obrigatórios</span>
          <button 
            onClick={acceptAll}
            className="text-xs font-bold text-[#00d4ff] hover:bg-[#00d4ff]/10 px-3 py-1.5 rounded-full transition-all border border-[#00d4ff]/20"
          >
            Aceitar tudo
          </button>
        </div>

        <div className="flex flex-col gap-4">
          {TERMS_LIST.map((term) => (
            <button 
              key={term.id}
              onClick={() => toggleItem(term.id)}
              className={cn(
                "flex items-start gap-4 p-4 rounded-3xl border transition-all text-left group",
                checkedItems.includes(term.id) 
                  ? "bg-[#00d4ff]/5 border-[#00d4ff]/30" 
                  : "bg-white/5 border-white/5 hover:border-white/10"
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all text-white",
                checkedItems.includes(term.id) 
                  ? "bg-[#00d4ff] border-[#00d4ff]" 
                  : "border-gray-600 group-hover:border-[#00d4ff]/50"
              )}>
                {checkedItems.includes(term.id) && <Check size={14} strokeWidth={4} />}
              </div>
              <div>
                <h4 className="font-bold text-sm text-gray-200 group-hover:text-white transition-colors">
                  {term.id}. {term.title}
                </h4>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  {term.text}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-8 p-6 bg-white/5 rounded-3xl border border-white/5 text-center">
            <p className="text-[10px] text-gray-500 leading-relaxed italic">
                Você pode rever nossos termos a qualquer momento em <br/>
                <span className="font-bold">Configurações → Termos e Privacidade</span>
            </p>
            <div className="flex justify-center gap-4 mt-3">
                <button className="text-[10px] uppercase font-black tracking-widest text-[#00d4ff] hover:underline">Termos de Uso</button>
                <div className="w-1 h-1 rounded-full bg-gray-600 self-center" />
                <button className="text-[10px] uppercase font-black tracking-widest text-[#00d4ff] hover:underline">Privacidade</button>
            </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a] to-transparent">
        <button 
          onClick={handleContinue}
          disabled={!allChecked || loading}
          className={cn(
            "w-full py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl transition-all flex items-center justify-center gap-3",
            allChecked 
              ? "bg-[#00d4ff] text-[#0a0a0a] shadow-[#00d4ff]/20 hover:scale-[1.02] active:scale-[0.98]" 
              : "bg-gray-800 text-gray-600 cursor-not-allowed"
          )}
        >
          {loading ? "Processando..." : (
            <>
              Continuar
              <ArrowRight size={20} />
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
