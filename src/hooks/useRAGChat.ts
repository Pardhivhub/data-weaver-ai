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
      // Step 1: Detect intent using enhanced detector
      const intent = detectIntent(query);
      setCurrentIntent(intent);

      // Step 2: RAG retrieval - find relevant tables
      const matches = retrieveRelevantSchemas(query, schemas, 5);
      
      if (matches.length === 0) {
        addMessage({
          role: 'assistant',
          content: `I couldn't find any relevant tables for "${query}". 

**Available tables:** ${schemas.slice(0, 5).map(s => s.tableName).join(', ')}${schemas.length > 5 ? ` (+${schemas.length - 5} more)` : ''}

Please try:
- Using a table name directly
- Describing the data you're looking for
- Checking if your database is connected`,
          intent,
        });
        setIsLoading(false);
        return;
      }

      const bestMatch = matches[0];
      setSelectedTable(bestMatch.schema);

      // Log RAG selection for debugging
      console.log('[RAG] Query:', query);
      console.log('[RAG] Intent:', intent.type, `(${Math.round(intent.confidence * 100)}%)`);
      console.log('[RAG] Selected:', bestMatch.schema.tableName, `(score: ${bestMatch.score.toFixed(1)})`);
      console.log('[RAG] Signals:', bestMatch.signals.join(', '));

      // Add assistant message placeholder
      const assistantMessage = addMessage({
        role: 'assistant',
        content: '',
        isStreaming: true,
        intent,
        selectedTable: bestMatch.schema.tableName,
      });

      // Step 3: Process based on intent
      if (intent.type === 'SQL') {
        await processSQLQuery(query, bestMatch.schema, intent, assistantMessage.id);
      } else {
        await processAnalysisQuery(query, bestMatch.schema, intent, assistantMessage.id);
      }

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('[RAG] Request aborted');
        return;
      }
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      console.error('[RAG] Error:', errorMessage);
      onError?.(errorMessage);
      addMessage({
        role: 'assistant',
        content: `⚠️ Error: ${errorMessage}\n\nPlease try again or rephrase your question.`,
      });
    } finally {
      setIsLoading(false);
    }
  }, [schemas, addMessage, updateMessage, onError]);

  const processSQLQuery = async (
    query: string,
    table: TableSchema,
    intent: IntentClassification,
    messageId: string
  ) => {
    try {
      const response = await supabase.functions.invoke('rag-query', {
        body: {
          query,
          table: {
            name: table.tableName,
            columns: table.columns,
            rowCount: table.rowCount,
            description: table.description,
          },
          intent: 'SQL',
          model,
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      const { sql, result, explanation, error } = response.data;

      if (error) {
        updateMessage(messageId, {
          content: `⚠️ ${error}\n\n${explanation || 'Please try rephrasing your question.'}`,
          isStreaming: false,
          intent,
        });
        return;
      }

      // Validate the generated SQL
      const validation = validateSQL(sql || '', [table]);
      
      if (sql && !validation.isSafe) {
        updateMessage(messageId, {
          content: `⚠️ Query blocked for safety:\n${validation.errors.join('\n')}\n\nPlease rephrase your question.`,
          isStreaming: false,
          intent,
        });
        return;
      }

      if (sql) {
        const queryResult: QueryResult = {
          success: true,
          data: result?.data || [],
          rowCount: result?.rowCount || 0,
          executionTime: result?.executionTime,
        };

        updateMessage(messageId, {
          content: explanation || 'Query executed successfully.',
          isStreaming: false,
          generatedSQL: sql,
          queryResult,
          intent,
        });
      } else {
        updateMessage(messageId, {
          content: explanation || 'Unable to generate a valid query. Please try rephrasing.',
          isStreaming: false,
          intent,
        });
      }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Query processing failed';
      updateMessage(messageId, {
        content: `❌ Error: ${errorMsg}`,
        isStreaming: false,
      });
    }
  };

  const processAnalysisQuery = async (
    query: string,
    table: TableSchema,
    intent: IntentClassification,
    messageId: string
  ) => {
    try {
      const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-query`;
      
      const response = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          query,
          table: {
            name: table.tableName,
            columns: table.columns,
            rowCount: table.rowCount,
            description: table.description,
          },
          intent: 'ANALYSIS',
          stream: true,
          model,
        }),
        signal: abortControllerRef.current?.signal,
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('Rate limited. Please wait a moment and try again.');
        }
        if (response.status === 402) {
          throw new Error('API credits exhausted. Please add credits to continue.');
        }
        throw new Error('Failed to get analysis response');
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let content = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        // Process complete lines
        let newlineIndex: number;
        while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
          let line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);

          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (line.startsWith(':') || line.trim() === '') continue;
          if (!line.startsWith('data: ')) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(jsonStr);
            const deltaContent = parsed.choices?.[0]?.delta?.content;
            if (deltaContent) {
              content += deltaContent;
              updateMessage(messageId, { content, isStreaming: true });
            }
          } catch {
            // Incomplete JSON, put it back
            buffer = line + '\n' + buffer;
            break;
          }
        }
      }

      // Final flush
      if (buffer.trim()) {
        for (let raw of buffer.split('\n')) {
          if (!raw || raw.startsWith(':') || raw.trim() === '') continue;
          if (!raw.startsWith('data: ')) continue;
          const jsonStr = raw.slice(6).trim();
          if (jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const deltaContent = parsed.choices?.[0]?.delta?.content;
            if (deltaContent) content += deltaContent;
          } catch { /* ignore */ }
        }
      }

      updateMessage(messageId, { content, isStreaming: false });

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return;
      }
      const errorMsg = error instanceof Error ? error.message : 'Analysis failed';
      updateMessage(messageId, {
        content: `❌ Error: ${errorMsg}`,
        isStreaming: false,
      });
    }
  };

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
