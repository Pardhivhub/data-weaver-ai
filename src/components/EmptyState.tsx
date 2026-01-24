import { Database, MessageSquare, Sparkles, Zap } from 'lucide-react';

export function EmptyState() {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-8">
        {/* Hero Icon */}
        <div className="relative mx-auto w-24 h-24">
          <div className="absolute inset-0 bg-primary/20 rounded-3xl blur-2xl animate-pulse" />
          <div className="relative w-full h-full rounded-3xl bg-gradient-to-br from-primary/30 to-info/30 border border-primary/20 flex items-center justify-center">
            <Sparkles className="w-10 h-10 text-primary" />
          </div>
        </div>

        {/* Title */}
        <div>
          <h2 className="text-2xl font-bold text-foreground mb-2">
            Ask anything about your data
          </h2>
          <p className="text-muted-foreground">
            I can query your database, analyze relationships, and explain patterns in your data.
          </p>
        </div>

        {/* Features */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="space-y-2">
            <div className="w-10 h-10 mx-auto rounded-xl bg-primary/10 flex items-center justify-center">
              <Database className="w-5 h-5 text-primary" />
            </div>
            <p className="text-xs text-muted-foreground">SQL Queries</p>
          </div>
          <div className="space-y-2">
            <div className="w-10 h-10 mx-auto rounded-xl bg-info/10 flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-info" />
            </div>
            <p className="text-xs text-muted-foreground">Analysis</p>
          </div>
          <div className="space-y-2">
            <div className="w-10 h-10 mx-auto rounded-xl bg-success/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-success" />
            </div>
            <p className="text-xs text-muted-foreground">Real-time</p>
          </div>
        </div>

        {/* Tips */}
        <div className="text-left space-y-2 p-4 rounded-xl bg-muted/30 border border-border/50">
          <p className="text-xs font-medium text-foreground">Try asking:</p>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• "Show me the top 10 customers by revenue"</li>
            <li>• "Why might sales be declining in Q4?"</li>
            <li>• "Count all orders from last month"</li>
            <li>• "Explain the relationship between users and orders"</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
