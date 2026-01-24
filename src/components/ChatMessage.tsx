import { Message } from '@/types/rag';
import { cn } from '@/lib/utils';
import { Database, Brain, Bot, User, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { formatSQLForDisplay } from '@/lib/sql-validator';
import { Button } from '@/components/ui/button';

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
            : 'bg-secondary text-secondary-foreground'
        )}
      >
        {isUser ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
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
              <pre className="code-block p-3 overflow-x-auto text-sm text-primary">
                <code>{formatSQLForDisplay(message.generatedSQL)}</code>
              </pre>
            </div>
          )}

          {/* Query Results */}
          {message.queryResult?.success && message.queryResult.data && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Results ({message.queryResult.rowCount} rows)
                </span>
                {message.queryResult.executionTime && (
                  <span className="text-xs text-muted-foreground">
                    {message.queryResult.executionTime}ms
                  </span>
                )}
              </div>
              <div className="code-block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {message.queryResult.data.length > 0 &&
                        Object.keys(message.queryResult.data[0]).map((key) => (
                          <th
                            key={key}
                            className="px-3 py-2 text-left font-medium text-muted-foreground"
                          >
                            {key}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {message.queryResult.data.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-b border-border/50 last:border-0">
                        {Object.values(row).map((value, j) => (
                          <td key={j} className="px-3 py-2 text-foreground">
                            {String(value)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {message.queryResult.data.length > 10 && (
                  <div className="px-3 py-2 text-xs text-muted-foreground text-center border-t border-border">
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
