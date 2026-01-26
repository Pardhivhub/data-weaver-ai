import { Database, Sparkles, Github, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatabaseSelector } from './DatabaseSelector';

interface HeaderProps {
  isConnected: boolean;
  schemaCount: number;
}

export function Header({ isConnected, schemaCount }: HeaderProps) {
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-xl sticky top-0 z-50">
      <div className="px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <img
              src="/triniti-logo.png"
              alt="TRINITI"
              className="h-8 w-auto"
            />
            <div>
              <h1 className="text-xl font-bold text-foreground">TRINITI AI</h1>
              <p className="text-xs text-muted-foreground">Intelligent Database Assistant</p>
            </div>
          </div>

          <div className="h-8 w-px bg-border/50" />

          <DatabaseSelector />
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground'
                }`}
            />
            <span className="text-sm text-muted-foreground">
              {isConnected ? `Connected • ${schemaCount} tables` : 'Not connected'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
