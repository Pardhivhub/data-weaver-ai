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
import { DEMO_SCHEMAS } from '@/lib/demo-database';
import { buildSchemaIndex } from '@/lib/schema-indexer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Database, Plug, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

const Index = () => {
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [connection, setConnection] = useState<DatabaseConnection | undefined>();
  const [schemas, setSchemas] = useState(DEMO_SCHEMAS);
  const [schemaIndex, setSchemaIndex] = useState(() => buildSchemaIndex(DEMO_SCHEMAS));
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

  // Auto-connect with demo data on mount
  useEffect(() => {
    const autoConnect = async () => {
      setIsConnecting(true);
      await new Promise(r => setTimeout(r, 500));
      setConnection({
        id: crypto.randomUUID(),
        name: 'Demo E-Commerce DB',
        type: 'postgresql',
        isConnected: true,
        lastSync: new Date(),
      });
      setSchemas(DEMO_SCHEMAS);
      setSchemaIndex(buildSchemaIndex(DEMO_SCHEMAS));
      setIsConnecting(false);
    };
    autoConnect();
  }, []);

  const handleConnect = async (conn: Omit<DatabaseConnection, 'id' | 'isConnected' | 'lastSync'>) => {
    setIsConnecting(true);
    await new Promise(r => setTimeout(r, 1000));
    
    const newConnection = {
      ...conn,
      id: crypto.randomUUID(),
      isConnected: true,
      lastSync: new Date(),
    };
    
    setConnection(newConnection);
    setSchemas(DEMO_SCHEMAS);
    setSchemaIndex(buildSchemaIndex(DEMO_SCHEMAS));
    setIsConnecting(false);
    
    toast({ 
      title: '✅ Connected', 
      description: `Connected to ${conn.name} with ${DEMO_SCHEMAS.length} tables (${schemaIndex.totalRows.toLocaleString()} rows)` 
    });
  };

  const handleDisconnect = () => {
    setConnection(undefined);
    setSchemas([]);
    setSchemaIndex(buildSchemaIndex([]));
    clearMessages();
  };

  const handleSync = async () => {
    setIsConnecting(true);
    await new Promise(r => setTimeout(r, 800));
    if (connection) {
      setConnection({ ...connection, lastSync: new Date() });
      setSchemaIndex(buildSchemaIndex(schemas));
    }
    setIsConnecting(false);
    toast({ title: '✅ Synced', description: 'Schema index refreshed successfully' });
  };

  return (
    <div className="h-screen flex flex-col bg-background">
      <Header isConnected={!!connection?.isConnected} schemaCount={schemas.length} />

      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-80 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
          <Tabs defaultValue="schema" className="flex-1 flex flex-col">
            <TabsList className="mx-4 mt-4 grid grid-cols-2">
              <TabsTrigger value="schema" className="gap-2">
                <Database className="w-4 h-4" /> Schema
              </TabsTrigger>
              <TabsTrigger value="connection" className="gap-2">
                <Plug className="w-4 h-4" /> Connect
              </TabsTrigger>
            </TabsList>
            
            {/* Schema Stats */}
            {connection?.isConnected && (
              <div className="px-4 py-2 flex gap-2 flex-wrap">
                <Badge variant="secondary" className="text-xs">
                  {schemaIndex.totalTables} tables
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {schemaIndex.totalColumns} columns
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {schemaIndex.totalRows.toLocaleString()} rows
                </Badge>
              </div>
            )}
            
            <TabsContent value="schema" className="flex-1 mt-0">
              <SchemaExplorer schemas={schemas} />
            </TabsContent>
            <TabsContent value="connection" className="flex-1 mt-0">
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
          
          {/* AI Powered Badge */}
          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Sparkles className="w-3 h-3 text-primary" />
              <span>Powered by Lovable AI (Free)</span>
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
