import { useState } from 'react';
import { DatabaseConnection } from '@/types/rag';
import { cn } from '@/lib/utils';
import {
  Database,
  Plug,
  Unplug,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Server,
  User,
  Key,
  Globe,
  Network
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ConnectionPanelProps {
  connection?: DatabaseConnection;
  onConnect: (connection: Omit<DatabaseConnection, 'id' | 'isConnected' | 'lastSync'>) => Promise<void>;
  onDisconnect: () => void;
  onSync: () => Promise<void>;
  isLoading: boolean;
}

export function ConnectionPanel({
  connection,
  onConnect,
  onDisconnect,
  onSync,
  isLoading,
}: ConnectionPanelProps) {
  const { toast } = useToast();
  const [dbType, setDbType] = useState<'sqlite' | 'postgresql' | 'mysql'>('postgresql');

  // Easy Connect Fields
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('5432');
  const [username, setUsername] = useState('postgres');
  const [password, setPassword] = useState('');
  const [database, setDatabase] = useState('triniti_db');

  // Advanced Connect Fields
  const [connectionString, setConnectionString] = useState('');

  const handleConnect = async (useString = false) => {
    let finalConnectionString = connectionString;

    if (!useString) {
      if (dbType === 'sqlite') {
        finalConnectionString = database; // For SQLite, just file path
      } else if (dbType === 'postgresql') {
        const auth = password ? `${username}:${password}` : username;
        finalConnectionString = `postgresql://${auth}@${host}:${port}/${database}`;
      }
    }

    try {
      // 1. Call API to switch backend database
      const response = await fetch('http://localhost:8000/api/switch-database', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connection_string: finalConnectionString }),
      });

      const result = await response.json();

      if (result.status === 'success') {
        // 2. Notify parent to refresh schemas
        await onConnect({
          name: database || 'Database',
          type: dbType,
          connectionString: finalConnectionString,
        });

        toast({
          title: '✅ Connected Successfully',
          description: `Connected to ${database}`,
        });
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        title: 'Connection Failed',
        description: error instanceof Error ? error.message : 'Could not connect to database',
        variant: 'destructive',
      });
    }
  };

  if (connection?.isConnected) {
    return (
      <div className="p-4 space-y-4">
        {/* Connected State */}
        <div className="glass-card p-4 flex items-center gap-3 bg-emerald-500/10 border-emerald-500/20">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-foreground">{connection.name}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Connected to {connection.type}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 border-primary/20 hover:bg-primary/10"
            onClick={onSync}
            disabled={isLoading}
          >
            <RefreshCw className={cn('w-4 h-4 mr-2', isLoading && 'animate-spin')} />
            Sync Schema
          </Button>
          <Button
            variant="ghost"
            onClick={onDisconnect}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Unplug className="w-4 h-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Plug className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="font-medium text-foreground">New Connection</p>
          <p className="text-xs text-muted-foreground">
            Connect your local database
          </p>
        </div>
      </div>

      <Tabs defaultValue="easy" className="w-full flex-1 flex flex-col">
        <TabsList className="grid w-full grid-cols-2 mb-4">
          <TabsTrigger value="easy">Easy Connect</TabsTrigger>
          <TabsTrigger value="manual">Connection String</TabsTrigger>
        </TabsList>

        <TabsContent value="easy" className="space-y-4 flex-1">
          <div className="space-y-2">
            <Label>Database Type</Label>
            <Select value={dbType} onValueChange={(v) => {
              setDbType(v as any);
              if (v === 'sqlite') {
                setPort('');
                setHost('');
              } else {
                setPort('5432');
                setHost('localhost');
              }
            }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="postgresql">PostgreSQL</SelectItem>
                <SelectItem value="mysql">MySQL</SelectItem>
                <SelectItem value="sqlite">SQLite</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {dbType !== 'sqlite' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Host</Label>
                  <div className="relative">
                    <Globe className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      className="pl-9"
                      placeholder="localhost"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Port</Label>
                  <div className="relative">
                    <Network className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={port}
                      onChange={(e) => setPort(e.target.value)}
                      className="pl-9"
                      placeholder="5432"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Username</Label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="pl-9"
                      placeholder="postgres"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Password</Label>
                  <div className="relative">
                    <Key className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9"
                      placeholder="Optional"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label>{dbType === 'sqlite' ? 'File Path' : 'Database Name'}</Label>
            <div className="relative">
              <Database className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={database}
                onChange={(e) => setDatabase(e.target.value)}
                className="pl-9"
                placeholder={dbType === 'sqlite' ? '/path/to/db.sqlite' : 'my_database'}
              />
            </div>
          </div>

          <Button
            onClick={() => handleConnect(false)}
            disabled={isLoading}
            className="w-full mt-4 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-lg shadow-primary/20"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Plug className="w-4 h-4 mr-2" />
                Connect Database
              </>
            )}
          </Button>
        </TabsContent>

        <TabsContent value="manual" className="space-y-4">
          <div className="space-y-2">
            <Label>Connection String</Label>
            <Input
              value={connectionString}
              onChange={(e) => setConnectionString(e.target.value)}
              placeholder="postgresql://user:password@localhost:5432/dbname"
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Format: type://user:password@host:port/database
            </p>
          </div>

          <Button
            onClick={() => handleConnect(true)}
            disabled={isLoading || !connectionString}
            className="w-full"
          >
            Connect via String
          </Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}
