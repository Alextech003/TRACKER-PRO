import { useState, useEffect } from 'react';
import { X, MessageSquareText } from 'lucide-react';
import { Link } from 'react-router';

export function NewFeatureModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
       const hasSeenFeature = localStorage.getItem('hasSeenChatFeature');
       if (!hasSeenFeature) {
          const timer = setTimeout(() => {
            setIsOpen(true);
          }, 1500);
          return () => clearTimeout(timer);
       }
    } catch (e) {
       console.error("Local storage error", e);
    }
  }, []);

  const handleClose = () => {
    try {
       localStorage.setItem('hasSeenChatFeature', 'true');
    } catch(e) {
       console.error(e);
    }
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-[#1C1C1E] border border-amber-500/30 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl shadow-amber-500/10 relative transform transition-all scale-100 animate-in zoom-in-95 duration-300">
        <button 
          onClick={handleClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
        >
          <X size={24} />
        </button>

        <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center text-amber-500 mb-6 border border-amber-500/20">
          <MessageSquareText size={32} />
        </div>

        <h2 className="text-2xl font-black text-white mb-2 italic tracking-tight">NOVIDADE NA ÁREA!</h2>
        
        <div className="space-y-4 text-slate-300 text-sm mb-8">
          <p>
            Lançamos o <strong className="text-amber-500">Chat da Equipe</strong>, um espaço exclusivo para você trocar dicas, tirar dúvidas e compartilhar experiências em tempo real.
          </p>
          <ul className="space-y-2">
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
               Notificações de novas mensagens
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
               Histórico completo de conversas
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-500"></span>
               Identificação rápida do time
            </li>
          </ul>
        </div>

        <Link 
          to="/chat" 
          onClick={handleClose}
          className="w-full bg-amber-500 text-black font-bold text-lg py-4 rounded-xl flex items-center justify-center cursor-pointer hover:bg-amber-400 active:scale-[0.98] transition-all"
        >
          Experimentar o Chat
        </Link>
        <button
           onClick={handleClose}
           className="w-full text-center text-xs font-semibold text-slate-500 mt-4 hover:text-white uppercase tracking-widest transition-colors"
        >
           Entendi, fechar
        </button>
      </div>
    </div>
  );
}
