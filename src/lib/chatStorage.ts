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
           audioUrl: doc.audioUrl || doc.audio_url,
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

export const sendChatMessage = async (userId: string, text: string, audioUrl?: string) => {
  try {
    const { error } = await supabase
      .from(COLLECTION_NAME)
      .insert({
        user_id: userId,
        text,
        audio_url: audioUrl,
        created_at: new Date().toISOString()
      });

    if (error) throw error;
  } catch (error) {
    console.error('Error sending message:', error);
    throw error;
  }
};

export const uploadAudio = async (audioBlob: Blob): Promise<string> => {
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.webm`;
  const filePath = `chat-audio/${fileName}`;
  
  const { error, data } = await supabase.storage
    .from('photos') // Reusing 'photos' bucket if we don't want to instruct creating a new bucket, or let's use 'attachments' if exists. Let's use 'photos' to be safe since it's probably already public.
    .upload(filePath, audioBlob, {
      contentType: 'audio/webm'
    });

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('photos')
    .getPublicUrl(filePath);

  return publicUrl;
};
