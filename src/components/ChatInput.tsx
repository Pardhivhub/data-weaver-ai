import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ChatInputProps {
  onSend: (message: string) => void;
  isLoading: boolean;
  onCancel?: () => void;
  placeholder?: string;
}

export function ChatInput({ onSend, isLoading, onCancel, placeholder }: ChatInputProps) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSubmit = () => {
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="space-y-4">

      {/* Input container */}
      <div className="relative glass-card rounded-2xl p-1.5 glow-subtle">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder || 'Ask about your data...'}
              disabled={isLoading}
              rows={1}
              className={cn(
                'w-full resize-none bg-transparent px-4 py-3 text-foreground placeholder:text-muted-foreground',
                'focus:outline-none disabled:opacity-50',
                'min-h-[48px] max-h-[200px]'
              )}
            />
          </div>

          {isLoading ? (
            <Button
              onClick={onCancel}
              size="icon"
              variant="destructive"
              className="h-12 w-12 rounded-xl shrink-0 transition-all"
            >
              <Square className="w-5 h-5" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={!input.trim()}
              size="icon"
              className={cn(
                'h-12 w-12 rounded-xl shrink-0 transition-all',
                input.trim()
                  ? 'bg-primary hover:bg-primary/90 glow-primary'
                  : 'bg-muted hover:bg-muted/80'
              )}
            >
              <Send className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Keyboard hint */}
      <p className="text-center text-xs text-muted-foreground">
        Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">Enter</kbd> to send, <kbd className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">Shift + Enter</kbd> for new line
      </p>
    </div>
  );
}
