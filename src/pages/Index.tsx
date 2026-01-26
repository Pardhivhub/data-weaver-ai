import { useState, useRef, useEffect } from 'react';
import { Header } from '@/components/Header';
import { SchemaExplorer } from '@/components/SchemaExplorer';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { ChatMessage } from '@/components/ChatMessage';
import { ChatInput } from '@/components/ChatInput';
import { EmptyState } from '@/components/EmptyState';
import { ModelSelector } from '@/components/ModelSelector';
import { useRAGChat } from '@/hooks/useRAGChat';
import { DatabaseConnection } from '@/types/rag';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Database, Plug, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

const Index = () => {
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [connection, setConnection] = useState<DatabaseConnection | undefined>();
  const [schemas, setSchemas] = useState<any[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [selectedModel, setSelectedModel] = useState('google/gemini-3-flash-preview');

  const { messages, isLoading, processQuery, clearMessages, cancelRequest } = useRAGChat({
    schemas,
    model: selectedModel,
    onError: (error) => toast({ title: 'Error', description: error, variant: 'destructive' }),
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Function to fetch schemas from backend
  const fetchSchemas = async () => {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const response = await fetch(`${apiUrl}/api/schemas`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Failed to fetch schemas", error);
      throw error;
    }
  };

  // Auto-connect on mount
  useEffect(() => {
    const autoConnect = async () => {
      setIsConnecting(true);
      try {
        const data = await fetchSchemas();

        setConnection({
          id: crypto.randomUUID(),
          name: 'PostgreSQL Database',
          type: 'postgresql',
          isConnected: true,
          lastSync: new Date(),
        });
        setSchemas(data);
      } catch (error) {
        toast({ title: 'Connection Failed', description: 'Could not connect to backend', variant: 'destructive' });
      } finally {
        setIsConnecting(false);
      }
    };
    autoConnect();
  }, []);

  const handleConnect = async (conn: Omit<DatabaseConnection, 'id' | 'isConnected' | 'lastSync'>) => {
    setIsConnecting(true);
    setIsConnecting(true);
    // Removed artificial delay

    try {
      const data = await fetchSchemas();

      const newConnection = {
        ...conn,
        id: crypto.randomUUID(),
        isConnected: true,
        lastSync: new Date(),
      };

      setConnection(newConnection);
      setSchemas(data);

      toast({
        title: 'Connected',
        description: `Connected to ${conn.name} with ${data.length} tables`
      });
    } catch (error) {
      toast({ title: 'Connection Failed', description: 'Could not connect to backend', variant: 'destructive' });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setConnection(undefined);
    setSchemas([]);
    clearMessages();
    toast({ title: 'Disconnected', description: 'Database connection closed' });
  };

  const handleSync = async () => {
    setIsConnecting(true);
    try {
      const data = await fetchSchemas();
      setSchemas(data);
      if (connection) {
        setConnection({ ...connection, lastSync: new Date() });
      }
      toast({ title: 'Synced', description: 'Schema index refreshed successfully' });
    } catch (e) {
      toast({ title: 'Sync Failed', variant: 'destructive' });
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      <Header isConnected={!!connection?.isConnected} schemaCount={schemas.length} />

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-80 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
          <Tabs defaultValue="schema" className="flex-1 flex flex-col min-h-0 h-full">
            <TabsList className="mx-4 mt-4 grid grid-cols-2">
              <TabsTrigger value="schema" className="gap-2">
                <Database className="w-4 h-4" /> Schema
              </TabsTrigger>
              <TabsTrigger value="connection" className="gap-2">
                <Plug className="w-4 h-4" /> Connect
              </TabsTrigger>
            </TabsList>

            {/* Schema Stats - Removed (Duplicate) */}

            <TabsContent value="schema" className="flex-1 mt-0 flex flex-col min-h-0 h-full overflow-hidden">
              <SchemaExplorer schemas={schemas} />
            </TabsContent>
            <TabsContent value="connection" className="flex-1 mt-0 flex flex-col min-h-0 h-full overflow-hidden">
              <ConnectionPanel
                connection={connection}
                onConnect={handleConnect}
                onDisconnect={handleDisconnect}
                onSync={handleSync}
                isLoading={isConnecting}
              />
            </TabsContent>
          </Tabs>
          {/* AI Model Selector */}
          <div className="p-4 border-t border-border">
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground font-medium">AI Model</span>
              <ModelSelector value={selectedModel} onChange={setSelectedModel} />
            </div>
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col min-w-0">
          {messages.length === 0 ? (
            <EmptyState />
          ) : (
            <ScrollArea className="flex-1 p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.map((msg) => (
                  <ChatMessage key={msg.id} message={msg} />
                ))}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
          )}

          {/* Input */}
          <div className="p-6 border-t border-border bg-background/50 backdrop-blur-xl">
            <div className="max-w-3xl mx-auto">
              <ChatInput
                onSend={processQuery}
                isLoading={isLoading}
                onCancel={cancelRequest}
                placeholder={schemas.length ? 'Ask about your data...' : 'Connect a database to start...'}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Index;
