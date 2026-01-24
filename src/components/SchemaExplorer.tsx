import { useState } from 'react';
import { TableSchema } from '@/types/rag';
import { cn } from '@/lib/utils';
import { 
  Database, 
  Table2, 
  ChevronRight, 
  ChevronDown, 
  Rows3,
  Key,
  Link2,
  Search
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';

interface SchemaExplorerProps {
  schemas: TableSchema[];
  selectedTable?: string;
  onTableSelect?: (table: TableSchema) => void;
}

export function SchemaExplorer({ schemas, selectedTable, onTableSelect }: SchemaExplorerProps) {
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');

  const toggleTable = (tableName: string) => {
    const next = new Set(expandedTables);
    if (next.has(tableName)) {
      next.delete(tableName);
    } else {
      next.add(tableName);
    }
    setExpandedTables(next);
  };

  const filteredSchemas = schemas.filter(schema =>
    schema.tableName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    schema.columns.some(col => col.name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalRows = schemas.reduce((sum, s) => sum + s.rowCount, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2 mb-3">
          <Database className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-foreground">Schema Explorer</h2>
        </div>
        
        <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
          <span className="flex items-center gap-1">
            <Table2 className="w-3.5 h-3.5" />
            {schemas.length} tables
          </span>
          <span className="flex items-center gap-1">
            <Rows3 className="w-3.5 h-3.5" />
            {totalRows.toLocaleString()} rows
          </span>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search tables & columns..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-muted/50 border-border"
          />
        </div>
      </div>

      {/* Table List */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {filteredSchemas.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No tables found
            </div>
          ) : (
            filteredSchemas.map((schema) => (
              <div key={schema.tableName} className="mb-1">
                {/* Table Header */}
                <button
                  onClick={() => {
                    toggleTable(schema.tableName);
                    onTableSelect?.(schema);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors',
                    'hover:bg-secondary/50',
                    selectedTable === schema.tableName && 'bg-primary/10 text-primary'
                  )}
                >
                  {expandedTables.has(schema.tableName) ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                  )}
                  <Table2 className={cn(
                    'w-4 h-4',
                    selectedTable === schema.tableName ? 'text-primary' : 'text-muted-foreground'
                  )} />
                  <span className="flex-1 font-medium text-sm truncate">
                    {schema.tableName}
                  </span>
                  <span className={cn(
                    'text-xs px-1.5 py-0.5 rounded',
                    schema.rowCount === 0 
                      ? 'bg-destructive/20 text-destructive' 
                      : 'bg-muted text-muted-foreground'
                  )}>
                    {schema.rowCount.toLocaleString()}
                  </span>
                </button>

                {/* Columns */}
                {expandedTables.has(schema.tableName) && (
                  <div className="ml-6 pl-3 border-l border-border/50 py-1">
                    {schema.columns.map((column) => (
                      <div
                        key={column.name}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm"
                      >
                        {column.isPrimaryKey ? (
                          <Key className="w-3.5 h-3.5 text-warning" />
                        ) : column.isForeignKey ? (
                          <Link2 className="w-3.5 h-3.5 text-info" />
                        ) : (
                          <span className="w-3.5" />
                        )}
                        <span className="flex-1 text-muted-foreground truncate">
                          {column.name}
                        </span>
                        <span className="text-xs text-muted-foreground/60 font-mono">
                          {column.type}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
