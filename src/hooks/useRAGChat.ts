import { useState, useCallback, useRef } from 'react';
import { Message, TableSchema, IntentClassification, QueryResult } from '@/types/rag';
import { detectIntent } from '@/lib/intent-detector';
import { retrieveRelevantSchemas } from '@/lib/schema-indexer';
import { validateSQL } from '@/lib/sql-validator';
import { supabase } from '@/integrations/supabase/client';

interface UseRAGChatOptions {
  schemas: TableSchema[];
  model: string;
  onError?: (error: string) => void;
}

export function useRAGChat({ schemas, model, onError }: UseRAGChatOptions) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentIntent, setCurrentIntent] = useState<IntentClassification | null>(null);
  const [selectedTable, setSelectedTable] = useState<TableSchema | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const addMessage = useCallback((message: Omit<Message, 'id' | 'timestamp'>) => {
    const newMessage: Message = {
      ...message,
      id: crypto.randomUUID(),
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, newMessage]);
    return newMessage;
  }, []);

  const updateMessage = useCallback((id: string, updates: Partial<Message>) => {
    setMessages(prev =>
      prev.map(msg => (msg.id === id ? { ...msg, ...updates } : msg))
    );
  }, []);

  const processQuery = useCallback(async (query: string) => {
    if (!query.trim()) return;

    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    // Add user message
    addMessage({ role: 'user', content: query });

    setIsLoading(true);

    try {
      const assistantMessage = addMessage({
        role: 'assistant',
        content: '',
        isStreaming: true,
      });

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.statusText}`);
      }

      const data = await response.json();

      // Map backend response to frontend types
      const intentType = data.intent === 'SQL' ? 'SQL' : 'ANALYSIS';
      const intent: IntentClassification = {
        type: intentType,
        confidence: 1.0,
        keywords: []
      };

      setCurrentIntent(intent);

      // Update assistant message
      updateMessage(assistantMessage.id, {
        content: data.response,
        intent: intent,
        generatedSQL: data.sql || undefined,
        ragReasoning: data.rag_reasoning || [],
        queryResult: data.results ? {
          success: true,
          data: data.results,
          rowCount: data.results.length
        } : undefined,
        isStreaming: false
      });

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('[RAG] Request aborted');
        return;
      }
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      console.error('[RAG] Error:', errorMessage);
      onError?.(errorMessage);

      // We might not have a message ID easily if it failed before adding assistant message
      // but in this flow we added it early. 
      // Ideally we should track the ID.
      // For now, let's just add a new error message if needed or update the last one if we can find it.
      // A better approach in this simplified rewrite:
      setMessages(prev => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg.role === 'assistant' && lastMsg.isStreaming) {
          return prev.map(msg => msg.id === lastMsg.id ? { ...msg, content: `⚠️ Error: ${errorMessage}`, isStreaming: false } : msg);
        }
        return [...prev, {
          id: crypto.randomUUID(),
          timestamp: new Date(),
          role: 'assistant',
          content: `⚠️ Error: ${errorMessage}`,
        }];
      });
    } finally {
      setIsLoading(false);
    }
  }, [addMessage, updateMessage, onError]);

  // Removed processSQLQuery and processAnalysisQuery as they are no longer used

  const clearMessages = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setMessages([]);
    setCurrentIntent(null);
    setSelectedTable(null);
  }, []);

  const cancelRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsLoading(false);
    }
  }, []);

  return {
    messages,
    isLoading,
    currentIntent,
    selectedTable,
    processQuery,
    clearMessages,
    cancelRequest,
  };
}
