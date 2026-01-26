import { Message } from '@/types/rag';
import { cn } from '@/lib/utils';
import { Database, Brain, Bot, User, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { formatSQLForDisplay } from '@/lib/sql-validator';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Layers } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={cn(
        'flex gap-4 animate-fade-in-up',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          'flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center',
          isUser
            ? 'bg-primary/20 text-primary'
            : 'bg-secondary text-secondary-foreground p-1.5'
        )}
      >
        {isUser ? (
          <User className="w-5 h-5" />
        ) : (
          <img
            src="/triniti-logo.png"
            alt="TRINITI"
            className="w-full h-full object-contain"
          />
        )}
      </div>

      {/* Content */}
      <div
        className={cn(
          'flex-1 max-w-[80%] space-y-3',
          isUser ? 'text-right' : 'text-left'
        )}
      >
        {/* Intent Badge */}
        {isAssistant && message.intent && (
          <div className={cn('flex gap-2', isUser ? 'justify-end' : 'justify-start')}>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
                message.intent.type === 'SQL' ? 'intent-sql' : 'intent-analysis'
              )}
            >
              {message.intent.type === 'SQL' ? (
                <Database className="w-3 h-3" />
              ) : (
                <Brain className="w-3 h-3" />
              )}
              {message.intent.type === 'SQL' ? 'Data Query' : 'Analysis'}
              <span className="opacity-60">
                ({Math.round(message.intent.confidence * 100)}%)
              </span>
            </span>

            {message.selectedTable && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                {message.selectedTable}
              </span>
            )}
          </div>
        )}

        {/* Message Bubble */}
        <div
          className={cn(
            'glass-card rounded-2xl px-4 py-3',
            isUser ? 'rounded-tr-sm' : 'rounded-tl-sm'
          )}
        >
          {/* RAG Reasoning / Retrieved Tables */}
          {isAssistant && message.ragReasoning && message.ragReasoning.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2 pt-1 border-b border-border/10 pb-2">
              <div className="flex items-center gap-1.5 w-full mb-1">
                <Layers className="w-3 h-3 text-muted-foreground" />
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Retrieved Tables
                </span>
              </div>
              {message.ragReasoning.map((rag, i) => (
                <Badge key={i} variant="outline" className="text-[10px] py-0 h-5 bg-background/50 border-primary/20 text-muted-foreground whitespace-nowrap">
                  {rag.table_name}
                  <span className="ml-1.5 opacity-60">{(rag.score * 100).toFixed(0)}%</span>
                </Badge>
              ))}
            </div>
          )}

          {/* Message content */}
          <div className="prose prose-invert prose-sm max-w-none">
            {message.isStreaming && !message.content ? (
              <div className="flex gap-1.5 py-2">
                <span className="typing-dot w-2 h-2 bg-primary rounded-full" />
                <span className="typing-dot w-2 h-2 bg-primary rounded-full" />
                <span className="typing-dot w-2 h-2 bg-primary rounded-full" />
              </div>
            ) : (
              <p className="whitespace-pre-wrap">{message.content}</p>
            )}
          </div>

          {/* Generated SQL */}
          {message.generatedSQL && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Generated SQL
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => copyToClipboard(message.generatedSQL!)}
                >
                  {copied ? (
                    <Check className="w-3 h-3 text-success" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </Button>
              </div>
              <pre className="bg-slate-900 border border-primary/30 rounded-lg p-4 overflow-x-auto text-sm text-primary font-mono">
                <code>{formatSQLForDisplay(message.generatedSQL)}</code>
              </pre>
            </div>
          )}

          {/* Query Results */}
          {message.queryResult?.success && message.queryResult.data && message.queryResult.data.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-primary uppercase tracking-wide">
                  Results ({message.queryResult.rowCount} rows)
                </span>
                {message.queryResult.executionTime && (
                  <span className="text-xs text-success font-medium">
                    {message.queryResult.executionTime}ms
                  </span>
                )}
              </div>
              <div className="bg-slate-900 border border-border rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-[400px]"> {/* Added max-height for large result sets */}
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10"> {/* Sticky header */}
                      <tr className="bg-slate-800 border-b border-border shadow-sm">
                        {Object.keys(message.queryResult.data[0]).map((key) => (
                          <th
                            key={key}
                            className="px-4 py-3 text-left font-bold text-primary uppercase text-xs tracking-wider bg-slate-800"
                          >
                            {key}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {message.queryResult.data.slice(0, 10).map((row, i) => (
                        <tr
                          key={i}
                          className="hover:bg-slate-800/50 transition-colors"
                        >
                          {Object.values(row).map((value, j) => (
                            <td
                              key={j}
                              className="px-4 py-3 text-foreground font-medium whitespace-nowrap"
                            >
                              {value === null ? (
                                <span className="text-muted-foreground italic">null</span>
                              ) : typeof value === 'boolean' ? (
                                <span className={value ? 'text-success' : 'text-destructive'}>
                                  {String(value)}
                                </span>
                              ) : typeof value === 'number' ? (
                                <span className="text-accent font-mono">{value.toLocaleString()}</span>
                              ) : (
                                String(value)
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {message.queryResult.data.length > 10 && (
                  <div className="px-4 py-2 text-xs text-muted-foreground text-center bg-slate-800 border-t border-border">
                    Showing 10 of {message.queryResult.rowCount} rows
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Timestamp */}
        <span className="text-xs text-muted-foreground">
          {message.timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </div>
    </div>
  );
}
