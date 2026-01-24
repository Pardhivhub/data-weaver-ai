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
  Server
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
  const [dbType, setDbType] = useState<'sqlite' | 'postgresql' | 'mysql'>('sqlite');
  const [dbName, setDbName] = useState('');
  const [connectionString, setConnectionString] = useState('');

  const handleConnect = async () => {
    await onConnect({
      name: dbName || 'My Database',
      type: dbType,
      connectionString: connectionString || undefined,
    });
  };

  if (connection?.isConnected) {
    return (
      <div className="p-4 space-y-4">
        {/* Connected State */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-success/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-success" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-foreground">{connection.name}</p>
            <p className="text-xs text-muted-foreground capitalize">
              {connection.type} Database
            </p>
          </div>
        </div>

        {/* Last Sync */}
        {connection.lastSync && (
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <span>Last synced</span>
            <span>{connection.lastSync.toLocaleString()}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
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
    <div className="p-4 space-y-4">
      {/* Disconnected State */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
          <Database className="w-5 h-5 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium text-foreground">Connect Database</p>
          <p className="text-xs text-muted-foreground">
            Configure your database connection
          </p>
        </div>
      </div>

      {/* Connection Form */}
      <div className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="dbType">Database Type</Label>
          <Select value={dbType} onValueChange={(v) => setDbType(v as typeof dbType)}>
            <SelectTrigger>
              <SelectValue placeholder="Select database type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sqlite">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4" />
                  SQLite
                </div>
              </SelectItem>
              <SelectItem value="postgresql">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4" />
                  PostgreSQL
                </div>
              </SelectItem>
              <SelectItem value="mysql">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4" />
                  MySQL
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dbName">Database Name</Label>
          <Input
            id="dbName"
            placeholder="My Database"
            value={dbName}
            onChange={(e) => setDbName(e.target.value)}
            className="bg-muted/50"
          />
        </div>

        {dbType !== 'sqlite' && (
          <div className="space-y-2">
            <Label htmlFor="connectionString">Connection String</Label>
            <Input
              id="connectionString"
              type="password"
              placeholder="postgres://user:pass@host:5432/db"
              value={connectionString}
              onChange={(e) => setConnectionString(e.target.value)}
              className="bg-muted/50 font-mono text-sm"
            />
          </div>
        )}
      </div>

      <Button
        onClick={handleConnect}
        disabled={isLoading}
        className="w-full bg-primary hover:bg-primary/90"
      >
        <Plug className="w-4 h-4 mr-2" />
        {isLoading ? 'Connecting...' : 'Connect'}
      </Button>

      {/* Demo Mode Notice */}
      <div className="flex items-start gap-2 p-3 rounded-lg bg-info/10 border border-info/20">
        <AlertCircle className="w-4 h-4 text-info mt-0.5 shrink-0" />
        <p className="text-xs text-info">
          Demo mode: Uses sample data. Connect your own database for production use.
        </p>
      </div>
    </div>
  );
}
