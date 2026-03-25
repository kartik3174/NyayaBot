import { useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetOpenaiConversationQueryKey } from '@workspace/api-client-react';

export type LocalMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
};

export function useChatStream(conversationId: number | null, language = "en") {
  const [localMessages, setLocalMessages] = useState<LocalMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const queryClient = useQueryClient();

  const sendTextMessage = useCallback(async (content: string) => {
    if (!conversationId) return;

    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();

    // Optimistic UI update
    setLocalMessages(prev => [
      ...prev, 
      { id: userMsgId, role: 'user', content },
      { id: assistantMsgId, role: 'assistant', content: '', isStreaming: true }
    ]);
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/openai/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, language })
      });

      if (!response.ok || !response.body) throw new Error("Stream failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep the last incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            
            try {
              const data = JSON.parse(dataStr);
              if (data.done) {
                setIsStreaming(false);
                setLocalMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, isStreaming: false } : m));
                // Invalidate query to refetch final server state
                queryClient.invalidateQueries({ queryKey: getGetOpenaiConversationQueryKey(conversationId) });
              } else if (data.content) {
                setLocalMessages(prev => prev.map(m => {
                  if (m.id === assistantMsgId) {
                    return { ...m, content: m.content + data.content };
                  }
                  return m;
                }));
              }
            } catch (e) {
              console.error("Failed to parse SSE JSON:", e);
            }
          }
        }
      }
    } catch (err) {
      console.error("Chat streaming error:", err);
      setIsStreaming(false);
      setLocalMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, content: "Error connecting to AI.", isStreaming: false } : m));
    }
  }, [conversationId, language, queryClient]);

  const sendVoiceMessage = useCallback(async (base64Audio: string) => {
    if (!conversationId) return;

    const userMsgId = crypto.randomUUID();
    const assistantMsgId = crypto.randomUUID();

    setLocalMessages(prev => [
      ...prev, 
      { id: userMsgId, role: 'user', content: '🎤 Voice message' },
      { id: assistantMsgId, role: 'assistant', content: '', isStreaming: true }
    ]);
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/openai/conversations/${conversationId}/voice-messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: base64Audio })
      });

      if (!response.ok || !response.body) throw new Error("Stream failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullAudioBase64 = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; 

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            
            try {
              const data = JSON.parse(dataStr);
              if (data.done) {
                setIsStreaming(false);
                setLocalMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, isStreaming: false } : m));
                queryClient.invalidateQueries({ queryKey: getGetOpenaiConversationQueryKey(conversationId) });
                
                // Play audio if received
                if (fullAudioBase64) {
                  const audio = new Audio(`data:audio/mp3;base64,${fullAudioBase64}`);
                  audio.play().catch(e => console.error("Audio playback failed:", e));
                }
              } else if (data.type === 'transcript' && data.data) {
                setLocalMessages(prev => prev.map(m => {
                  if (m.id === assistantMsgId) {
                    return { ...m, content: m.content + data.data };
                  }
                  return m;
                }));
              } else if (data.type === 'audio' && data.data) {
                fullAudioBase64 += data.data;
              }
            } catch (e) {
              // ignore parse errors for partial chunks
            }
          }
        }
      }
    } catch (err) {
      console.error("Voice streaming error:", err);
      setIsStreaming(false);
      setLocalMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, content: "Error processing voice.", isStreaming: false } : m));
    }
  }, [conversationId, queryClient]);

  const clearLocalMessages = useCallback(() => setLocalMessages([]), []);

  return { localMessages, isStreaming, sendTextMessage, sendVoiceMessage, clearLocalMessages };
}
