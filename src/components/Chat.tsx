import { useEffect, useState, useRef, FormEvent } from 'react';
import { useAuth } from './AuthProvider';
import { ChatMessage } from '../types';
import { subscribeChatMessages, sendChatMessage, deleteChatMessage } from '../lib/chatStorage';
import { subscribeUsers, UserProfile } from '../lib/userStorage';
import { Send, ArrowLeft, Users, AlertTriangle, Trash2 } from 'lucide-react';
import { Link } from 'react-router';

export function Chat() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [users, setUsers] = useState<Record<string, UserProfile>>({});
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // First subscribe to users to resolve names
    const unsubscribeUsers = subscribeUsers((usersList) => {
      const lookup: Record<string, UserProfile> = {};
      usersList.forEach(u => {
        lookup[u.uid] = u;
      });
      setUsers(lookup);
      setUsersLoaded(true);
    });

    return () => unsubscribeUsers();
  }, []);

  useEffect(() => {
    if (!usersLoaded) return; // Wait for users mapping to initialize

    const unsubscribeMessages = subscribeChatMessages((data) => {
       setMessages(data);
       setLoading(false);
       setTableMissing(false);
    }, users);

    // If it's still loading after 3 seconds, it might be due to a missing table
    const timeout = setTimeout(() => {
      setLoading((prev) => {
        if (prev) {
          setTableMissing(true);
          return false;
        }
        return prev;
      });
    }, 3000);

    return () => {
      clearTimeout(timeout);
      unsubscribeMessages();
    };
  }, [users, usersLoaded]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (messages.length > 0) {
      try {
        localStorage.setItem('chat_last_read', new Date().toISOString());
      } catch (e) {
        console.error(e);
      }
    }
  }, [messages]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user) return;
    
    // Optimistic update
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      userId: user.id,
      text: newMessage.trim(),
      createdAt: new Date().toISOString(),
      user: {
        username: user.email?.split('@')[0] || 'Eu',
        email: user.email || ''
      }
    };
    
    setMessages(prev => [...prev, optimisticMsg]);
    const messageToSend = newMessage.trim();
    setNewMessage('');
    
    try {
      await sendChatMessage(user.id, messageToSend);
    } catch (err: any) {
      if (err?.code === '42P01') {
         setTableMissing(true);
      } else {
         alert('Erro ao enviar mensagem.');
      }
      // Revert optimistic update on error
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setNewMessage(messageToSend);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] flex flex-col font-sans">
      <header className="bg-[#1C1C1E] px-4 py-4 sticky top-0 z-10 flex items-center gap-4 border-b border-slate-800">
        <Link to="/" className="text-slate-400 hover:text-white transition-colors">
          <ArrowLeft size={24} />
        </Link>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Users size={18} className="text-amber-500" />
            Chat dos Técnicos
          </h1>
          <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 uppercase tracking-widest font-semibold flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full inline-block"></span> {Object.keys(users).length} ONLINE / Troca de Experiências
          </p>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 max-w-4xl mx-auto w-full">
        {tableMissing ? (
           <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl p-6 text-center max-w-xl mx-auto my-auto flex flex-col items-center">
             <AlertTriangle size={48} className="mb-4 text-red-500" />
             <h2 className="text-xl font-bold mb-2">Tabela Ausente</h2>
             <p className="text-sm">
               Foi detectado que o recurso de chat ainda não está configurado no seu banco de dados Supabase.
             </p>
             <p className="text-xs font-mono mt-4 p-4 bg-black/40 rounded-lg text-left block w-full text-slate-300">
                Execute o seguinte código SQL no Editor SQL do seu painel Supabase para ativar este recurso:
                <br /><br />
                CREATE TABLE public.chat_messages (<br />
                &nbsp;&nbsp;id uuid DEFAULT gen_random_uuid() PRIMARY KEY,<br />
                &nbsp;&nbsp;user_id uuid REFERENCES public.users(uid) NOT NULL,<br />
                &nbsp;&nbsp;text text NOT NULL,<br />
                &nbsp;&nbsp;created_at timestamptz DEFAULT now() NOT NULL<br />
                );<br />
                <br />
                -- Como você habilitou o RLS, certifique-se de adicionar regras de UPDATE para poder apagar mensagens!<br />
                -- Crie a regra: CREATE POLICY "Permitir update" ON public.chat_messages FOR UPDATE USING (true);<br />
                <br />
                -- Habilitar Realtime para esta tabela (necessário para mensagens em tempo real e não precisar atualizar a página)<br />
                ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;<br />
             </p>
           </div>
        ) : loading ? (
          <div className="flex-1 flex items-center justify-center">
            <span className="text-amber-500 animate-pulse text-sm font-bold">Carregando mensagens...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center flex-col text-slate-500">
             <Users size={48} className="mb-4 opacity-50" />
             <p className="text-sm">O chat está vazio.</p>
             <p className="text-xs mt-1">Seja o primeiro a enviar uma mensagem!</p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.userId === user?.id;
            
            // Generate a color based on user string to keep colors consistent
            const strSum = (msg.user?.username || 'U').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            const colors = ['text-blue-400', 'text-green-400', 'text-purple-400', 'text-pink-400', 'text-amber-400'];
            const colorClass = colors[strSum % colors.length];
            const senderName = msg.user?.username || msg.user?.email?.split('@')[0] || 'Técnico';

            const isDeleted = msg.text === '🚫 Mensagem apagada';

            return (
              <div key={msg.id} className={`flex flex-col max-w-[85%] ${isMe ? 'self-end' : 'self-start'} group`}>
                <div 
                  className={`rounded-2xl px-4 py-2.5 shadow-sm text-sm relative flex items-center gap-2 ${
                    isDeleted
                      ? 'bg-[#1C1C1E] text-slate-500 border border-slate-800 rounded-lg italic'
                      : isMe 
                        ? 'bg-amber-500 text-black rounded-tr-sm' 
                        : 'bg-[#1C1C1E] text-slate-200 border border-slate-800 rounded-tl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {!isDeleted && (
                       <span className={`font-bold ${isMe ? 'text-black/80' : colorClass}`}>
                         {senderName}:{' '}
                       </span>
                    )}
                    {msg.text}
                  </p>
                  
                  {isMe && !isDeleted && (
                    <button 
                      onClick={() => {
                        if (window.confirm('Tem certeza que deseja apagar esta mensagem?')) {
                          // Optimistic update
                          const oldText = msg.text;
                          setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, text: '🚫 Mensagem apagada' } : m));
                          
                          deleteChatMessage(msg.id).catch(e => {
                            console.error(e);
                            alert('Erro ao apagar mensagem (verifique as políticas de UPDATE)');
                            // Revert on error
                            setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, text: oldText } : m));
                          });
                        }
                      }}
                      className="absolute -left-10 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-400 p-2"
                      title="Apagar mensagem"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <span className={`text-[9px] text-slate-500 mt-1 uppercase mx-1 ${isMe ? 'text-right' : 'text-left'}`}>
                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </main>

      <footer className="bg-[#1C1C1E] p-4 border-t border-slate-800 sticky bottom-0">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-2">
          <input
            type="text"
            className="flex-1 bg-[#121214] border border-slate-800 rounded-full px-5 py-3 text-sm text-white focus:outline-none focus:border-amber-500 transition-colors"
            placeholder="Digite sua mensagem para a equipe..."
            value={newMessage}
            disabled={tableMissing}
            onChange={(e) => setNewMessage(e.target.value)}
          />
          <button
            type="submit"
            disabled={!newMessage.trim() || loading || tableMissing}
            className="w-12 h-12 rounded-full bg-amber-500 flex items-center justify-center text-black shrink-0 hover:bg-amber-400 disabled:opacity-50 disabled:hover:bg-amber-500 transition-colors"
          >
            <Send size={18} className="mr-0.5" />
          </button>
        </form>
      </footer>
    </div>
  );
}
