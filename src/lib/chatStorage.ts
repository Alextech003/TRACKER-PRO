import { supabase } from './supabase';
import { ChatMessage } from '../types';
import { UserProfile } from './userStorage';

const COLLECTION_NAME = 'chat_messages';

export const subscribeChatMessages = (
  callback: (messages: ChatMessage[]) => void,
  usersLookup?: Record<string, UserProfile>
) => {
  let isSubscribed = true;

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from(COLLECTION_NAME)
      .select('*')
      .order('created_at', { ascending: true })
      .limit(100);

    if (error) {
       // If table doesn't exist, we will likely get a 42P01 error (relation does not exist)
       console.error('Error fetching chat messages:', error);
       if (error.code === '42P01') {
         // Silently fail if table isn't created yet or notify
       }
       return;
    }

    if (isSubscribed && data) {
      const messages = data.map(doc => {
         const profile = usersLookup ? usersLookup[doc.userId || doc.user_id] : undefined;
         return {
           id: doc.id,
           userId: doc.userId || doc.user_id,
           text: doc.text,
           createdAt: doc.createdAt || doc.created_at,
           user: profile ? {
             username: profile.username,
             email: profile.email
           } : undefined
         };
      }) as ChatMessage[];
      callback(messages);
    }
  };

  fetchMessages();

  const channel = supabase
    .channel('public:chat_messages')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: COLLECTION_NAME },
      () => {
        fetchMessages();
      }
    )
    .subscribe();

  return () => {
    isSubscribed = false;
    supabase.removeChannel(channel);
  };
};

export const deleteChatMessage = async (messageId: string) => {
  try {
    const { error } = await supabase
      .from(COLLECTION_NAME)
      .update({ text: '🚫 Mensagem apagada' })
      .eq('id', messageId);

    if (error) throw error;
  } catch (error) {
    console.error('Error deleting message:', error);
    throw error;
  }
};

export const sendChatMessage = async (userId: string, text: string) => {
  try {
    const { error } = await supabase
      .from(COLLECTION_NAME)
      .insert({
        user_id: userId,
        text,
        created_at: new Date().toISOString()
      });

    if (error) throw error;
  } catch (error) {
    console.error('Error sending message:', error);
    throw error;
  }
};
