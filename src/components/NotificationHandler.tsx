import { useEffect, useState, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthProvider';
import { Bell, MessageCircle, X } from 'lucide-react';
import { Link } from 'react-router';

interface AppToast {
  id: string;
  title: string;
  body: string;
  type: 'chat' | 'service';
}

export function NotificationHandler() {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [toasts, setToasts] = useState<AppToast[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
    // Create audio object for foreground sound
    audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3');
  }, []);

  const requestPermission = async () => {
    if ('Notification' in window) {
      const result = await Notification.requestPermission();
      setPermission(result);
    }
  };

  const playNotificationSound = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(e => console.log('Audio autoplay blocked', e));
    }
  };

  const addToast = (toast: Omit<AppToast, 'id'>) => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  useEffect(() => {
    if (!user) return;

    const serviceChannel = supabase
      .channel('public:service_records:notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'service_records' },
        (payload) => {
          if (payload.new.userId === user.id) return;

          const record = payload.new;
          const make = record.vehicleMake || '';
          const model = record.vehicleModel || '';
          const title = 'Novo serviço registrado! 🚗';
          const body = `Veículo: ${make} ${model}. Confira o novo registro!`;

          playNotificationSound();
          addToast({ title, body, type: 'service' });

          if ('Notification' in window && Notification.permission === 'granted') {
             if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then((registration) => {
                   registration.showNotification(title, {
                     body: body,
                     icon: '/icon.svg',
                     vibrate: [200, 100, 200],
                     tag: 'new-service'
                   } as NotificationOptions);
                }).catch(() => {
                   new Notification(title, { body, icon: '/icon.svg' });
                });
             } else {
                new Notification(title, { body, icon: '/icon.svg' });
             }
          }
        }
      )
      .subscribe();

    const chatChannel = supabase
      .channel('public:chat_messages:notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages' },
        (payload) => {
          if (payload.new.user_id === user.id || payload.new.userId === user.id) return; 

          const title = 'Nova mensagem no Chat! 💬';
          const body = payload.new.text === '🎙️ Mensagem de voz' ? 'Sua equipe enviou um áudio.' : (payload.new.text.substring(0, 40) + (payload.new.text.length > 40 ? '...' : '') || `Sua equipe enviou uma nova mensagem.`);

          playNotificationSound();
          addToast({ title, body, type: 'chat' });

          if ('Notification' in window && Notification.permission === 'granted') {
             if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then((registration) => {
                   registration.showNotification(title, {
                     body: body,
                     icon: '/icon.svg',
                     vibrate: [200, 100, 200],
                     tag: 'new-chat-message'
                   } as NotificationOptions);
                }).catch(() => {
                   new Notification(title, { body, icon: '/icon.svg' });
                });
             } else {
                new Notification(title, { body, icon: '/icon.svg' });
             }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(serviceChannel);
      supabase.removeChannel(chatChannel);
    };
  }, [user]);

  return (
    <>
      {/* OS Permission Prompt (Only shows if default) */}
      {user && permission === 'default' && (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-slate-800 text-white p-4 rounded-xl shadow-lg border border-slate-700 z-50 flex flex-col gap-3">
          <div className="flex items-center gap-3 text-sm">
             <Bell className="w-5 h-5 text-yellow-500" />
             <p>Ative as notificações para ser alertado quando novos serviços forem cadastrados.</p>
          </div>
          <div className="flex justify-end gap-2">
             <button 
               onClick={() => setPermission('denied')}
               className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
             >
               Agora não
             </button>
             <button 
               onClick={requestPermission}
               className="bg-yellow-500 text-black px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-yellow-400 transition-colors"
             >
               Ativar Notificações
             </button>
          </div>
        </div>
      )}

      {/* Foreground Toasts */}
      <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map(toast => (
          <div key={toast.id} className="bg-[#1C1C1E] border border-slate-700 rounded-xl shadow-2xl p-4 flex gap-3 pointer-events-auto animate-in slide-in-from-top-2 fade-in duration-300">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${toast.type === 'chat' ? 'bg-amber-500/20 text-amber-500' : 'bg-blue-500/20 text-blue-500'}`}>
              {toast.type === 'chat' ? <MessageCircle size={20} /> : <Bell size={20} />}
            </div>
            <div className="flex-1 min-w-0">
               <p className="text-sm font-bold text-white truncate">{toast.title}</p>
               <p className="text-xs text-slate-400 mt-0.5 truncate">{toast.body}</p>
               {toast.type === 'chat' && (
                 <Link to="/chat" onClick={() => dismissToast(toast.id)} className="text-[10px] uppercase font-bold text-amber-500 mt-2 inline-block">Abrir Chat</Link>
               )}
            </div>
            <button onClick={() => dismissToast(toast.id)} className="text-slate-500 hover:text-white self-start">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
