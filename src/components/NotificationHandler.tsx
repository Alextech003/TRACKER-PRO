import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthProvider';
import { Bell } from 'lucide-react';

export function NotificationHandler() {
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if ('Notification' in window) {
      const result = await Notification.requestPermission();
      setPermission(result);
    }
  };

  useEffect(() => {
    if (!user) return;
    if (permission !== 'granted') return;

    const serviceChannel = supabase
      .channel('public:service_records:notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'service_records' },
        (payload) => {
          // Verify if it wasn't the current user who created this record to avoid double alerting them
          if (payload.new.userId === user.id) return;

          const record = payload.new;
          const make = record.vehicleMake || '';
          const model = record.vehicleModel || '';
          const title = 'Novo serviço registrado! 🚗';
          const body = `Veículo: ${make} ${model}. Confira o novo registro!`;

          // Handle Notification
          if ('Notification' in window && Notification.permission === 'granted') {
             // Try to use Service Worker to show notification so it works better on Android PWA
             if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then((registration) => {
                   registration.showNotification(title, {
                     body: body,
                     icon: '/icon.svg',
                     vibrate: [200, 100, 200],
                     tag: 'new-service'
                   } as NotificationOptions);
                }).catch(() => {
                   // Fallback for browsers without proper SW setup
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
          const body = `Sua equipe enviou uma nova mensagem.`;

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
  }, [user, permission]);

  if (!user || permission !== 'default') {
    return null;
  }

  return (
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
  );
}
