import { useState, useRef, useEffect } from 'react';
import { Header } from '@/components/Header';
import { SchemaExplorer } from '@/components/SchemaExplorer';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { ChatMessage } from '@/components/ChatMessage';
import { ChatInput } from '@/components/ChatInput';
import { EmptyState } from '@/components/EmptyState';
import { useRAGChat } from '@/hooks/useRAGChat';
import { TableSchema, DatabaseConnection } from '@/types/rag';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Database, Plug } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// Demo schemas for testing
const DEMO_SCHEMAS: TableSchema[] = [
  {
    tableName: 'users',
    rowCount: 15420,
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'email', type: 'varchar', nullable: false },
      { name: 'name', type: 'varchar', nullable: true },
      { name: 'created_at', type: 'timestamp', nullable: false },
      { name: 'status', type: 'varchar', nullable: false },
    ],
    description: 'User accounts and profiles',
  },
  {
    tableName: 'orders',
    rowCount: 89234,
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'user_id', type: 'uuid', nullable: false, isForeignKey: true },
      { name: 'total', type: 'decimal', nullable: false },
      { name: 'status', type: 'varchar', nullable: false },
      { name: 'created_at', type: 'timestamp', nullable: false },
    ],
    description: 'Customer orders',
  },
  {
    tableName: 'products',
    rowCount: 3421,
    columns: [
      { name: 'id', type: 'uuid', nullable: false, isPrimaryKey: true },
      { name: 'name', type: 'varchar', nullable: false },
      { name: 'price', type: 'decimal', nullable: false },
      { name: 'category', type: 'varchar', nullable: true },
      { name: 'stock', type: 'integer', nullable: false },
    ],
    description: 'Product catalog',
  },
];

const Index = () => {
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [connection, setConnection] = useState<DatabaseConnection | undefined>();
  const [schemas, setSchemas] = useState<TableSchema[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);

  const { messages, isLoading, processQuery, clearMessages } = useRAGChat({
    schemas,
    onError: (error) => toast({ title: 'Error', description: error, variant: 'destructive' }),
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleConnect = async (conn: Omit<DatabaseConnection, 'id' | 'isConnected' | 'lastSync'>) => {
    setIsConnecting(true);
    // Simulate connection with demo data
    await new Promise(r => setTimeout(r, 1000));
    setConnection({
      ...conn,
      id: crypto.randomUUID(),
      isConnected: true,
      lastSync: new Date(),
    });
    setSchemas(DEMO_SCHEMAS);
    setIsConnecting(false);
    toast({ title: 'Connected', description: `Connected to ${conn.name} with ${DEMO_SCHEMAS.length} tables` });
  };

  const handleDisconnect = () => {
    setConnection(undefined);
    setSchemas([]);
    clearMessages();
  };

  const handleSync = async () => {
    setIsConnecting(true);
    await new Promise(r => setTimeout(r, 800));
    if (connection) {
      setConnection({ ...connection, lastSync: new Date() });
    }
    setIsConnecting(false);
    toast({ title: 'Synced', description: 'Schema refreshed successfully' });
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
