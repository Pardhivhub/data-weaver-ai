import { useState, useCallback } from 'react';
import { Message, TableSchema, IntentClassification, QueryResult } from '@/types/rag';
import { detectIntent } from '@/lib/intent-detector';
import { matchSchemas } from '@/lib/schema-matcher';
import { validateSQL } from '@/lib/sql-validator';
import { supabase } from '@/integrations/supabase/client';

interface UseRAGChatOptions {
  schemas: TableSchema[];
  onError?: (error: string) => void;
}

export function useRAGChat({ schemas, onError }: UseRAGChatOptions) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentIntent, setCurrentIntent] = useState<IntentClassification | null>(null);
  const [selectedTable, setSelectedTable] = useState<TableSchema | null>(null);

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

    // Add user message
    const userMessage = addMessage({ role: 'user', content: query });

    setIsLoading(true);

    try {
      // Step 1: Detect intent
      const intent = detectIntent(query);
      setCurrentIntent(intent);

      // Step 2: Find relevant tables using RAG
      const matches = matchSchemas(query, schemas, 3);
      
      if (matches.length === 0) {
        addMessage({
          role: 'assistant',
          content: 'I couldn\'t find any relevant tables for your question. Please make sure you\'re asking about data that exists in the connected database.',
          intent,
        });
        setIsLoading(false);
        return;
      }

      const bestMatch = matches[0];
      setSelectedTable(bestMatch.table);

      // Add assistant message placeholder
      const assistantMessage = addMessage({
        role: 'assistant',
        content: '',
        isStreaming: true,
        intent,
        selectedTable: bestMatch.table.tableName,
      });

      // Step 3: Process based on intent
      if (intent.type === 'SQL') {
        await processSQLQuery(query, bestMatch.table, intent, assistantMessage.id);
      } else {
        await processAnalysisQuery(query, bestMatch.table, intent, assistantMessage.id);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
      onError?.(errorMessage);
      addMessage({
        role: 'assistant',
        content: `I encountered an error: ${errorMessage}. Please try again.`,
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
      // Call the RAG edge function to generate and execute SQL
      const response = await supabase.functions.invoke('rag-query', {
        body: {
          query,
          table: {
            name: table.tableName,
            columns: table.columns,
            rowCount: table.rowCount,
          },
          intent: 'SQL',
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      const { sql, result, explanation } = response.data;

      // Validate the generated SQL
      const validation = validateSQL(sql || '', [table]);
      
      let content = explanation || '';
      
      if (sql) {
        if (!validation.isSafe) {
          content = `⚠️ The generated query was blocked for safety reasons:\n${validation.errors.join('\n')}\n\nPlease rephrase your question.`;
        } else {
          const queryResult: QueryResult = {
            success: true,
            data: result?.data || [],
            rowCount: result?.rowCount || 0,
            executionTime: result?.executionTime,
          };

          updateMessage(messageId, {
            content,
            isStreaming: false,
            generatedSQL: sql,
            queryResult,
          });
          return;
        }
      }

      updateMessage(messageId, {
        content: content || 'I was unable to generate a valid query for your question.',
        isStreaming: false,
      });

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Query processing failed';
      updateMessage(messageId, {
        content: `Error processing query: ${errorMsg}`,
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
      // Stream the analysis response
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
          },
          intent: 'ANALYSIS',
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Failed to get analysis response');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let content = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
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
              // Ignore parse errors for partial chunks
            }
          }
        }
      }

      updateMessage(messageId, { content, isStreaming: false });

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Analysis failed';
      updateMessage(messageId, {
        content: `Error during analysis: ${errorMsg}`,
        isStreaming: false,
      });
    }
  };

  const clearMessages = useCallback(() => {
    setMessages([]);
    setCurrentIntent(null);
    setSelectedTable(null);
  }, []);

  return {
    messages,
    isLoading,
    currentIntent,
    selectedTable,
    processQuery,
    clearMessages,
  };
}
