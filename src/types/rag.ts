// RAG System Types

export interface TableSchema {
  tableName: string;
  columns: ColumnInfo[];
  rowCount: number;
  description?: string;
  domain?: string;
}

export interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  description?: string;
}

export interface SchemaMatch {
  table: TableSchema;
  confidence: number;
  matchedTerms: string[];
}

export type IntentType = 'SQL' | 'ANALYSIS' | 'UNKNOWN';

export interface IntentClassification {
  type: IntentType;
  confidence: number;
  keywords: string[];
}

export interface QueryResult {
  success: boolean;
  data?: Record<string, unknown>[];
  rowCount?: number;
  executionTime?: number;
  error?: string;
}

export interface SQLValidation {
  isValid: boolean;
  isSafe: boolean;
  errors: string[];
  warnings: string[];
}

export interface RAGReasoning {
  table_name: string;
  score: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  intent?: IntentClassification;
  selectedTable?: string;
  generatedSQL?: string;
  queryResult?: QueryResult;
  isStreaming?: boolean;
  ragReasoning?: RAGReasoning[];
}

export interface DatabaseConnection {
  id: string;
  name: string;
  type: 'sqlite' | 'postgresql' | 'mysql';
  connectionString?: string;
  isConnected: boolean;
  lastSync?: Date;
}

export interface ChatSession {
  id: string;
  messages: Message[];
  database?: DatabaseConnection;
  schemas: TableSchema[];
  createdAt: Date;
}

export interface RAGConfig {
  embeddingModel: string;
  llmModel: string;
  maxTables: number;
  confidenceThreshold: number;
  enableSQLRepair: boolean;
  maxRetries: number;
}
