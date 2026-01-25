import { TableSchema, IntentClassification, QueryResult } from '@/types/rag';
import { detectIntent } from './intent-detector';
import { validateSQL } from './sql-validator';
import { retrieveRelevantSchemas } from './schema-indexer';

export interface ProcessedQuery {
  originalQuery: string;
  intent: IntentClassification;
  relevantTables: { schema: TableSchema; score: number; signals: string[] }[];
  selectedTable: TableSchema | null;
  needsClarification: boolean;
  clarificationMessage?: string;
}

export function processUserQuery(
  query: string,
  schemas: TableSchema[]
): ProcessedQuery {
  // Step 1: Detect intent
  const intent = detectIntent(query);
  
  // Step 2: Retrieve relevant tables using RAG
  const relevantTables = retrieveRelevantSchemas(query, schemas, 5);
  
  // Step 3: Check if we need clarification
  let needsClarification = false;
  let clarificationMessage: string | undefined;
  let selectedTable: TableSchema | null = null;
  
  if (relevantTables.length === 0) {
    needsClarification = true;
    clarificationMessage = 'I could not find any tables matching your query. Please try rephrasing or specifying a table name.';
  } else if (relevantTables.length > 1 && 
             relevantTables[0].score < relevantTables[1].score * 1.5) {
    // Close scores - might need clarification
    const topTables = relevantTables.slice(0, 3).map(t => t.schema.tableName);
    clarificationMessage = `I found multiple relevant tables: ${topTables.join(', ')}. Which one would you like to query?`;
    needsClarification = false; // Still proceed with best match
    selectedTable = relevantTables[0].schema;
  } else if (relevantTables.length > 0) {
    selectedTable = relevantTables[0].schema;
  }
  
  // Step 4: For SQL intent, check for column mismatches
  if (intent.type === 'SQL' && selectedTable) {
    const columnMismatches = findColumnMismatches(query, selectedTable);
    if (columnMismatches.length > 0) {
      clarificationMessage = `I noticed you mentioned "${columnMismatches[0].mentioned}" but the table has "${columnMismatches[0].suggestion}". Did you mean "${columnMismatches[0].suggestion}"?`;
    }
  }
  
  return {
    originalQuery: query,
    intent,
    relevantTables,
    selectedTable,
    needsClarification,
    clarificationMessage,
  };
}

interface ColumnMismatch {
  mentioned: string;
  suggestion: string;
  confidence: number;
}

function findColumnMismatches(query: string, table: TableSchema): ColumnMismatch[] {
  const mismatches: ColumnMismatch[] = [];
  const queryTerms = query.toLowerCase().split(/\s+/);
  const columnNames = table.columns.map(c => c.name.toLowerCase());
  
  for (const term of queryTerms) {
    // Skip common words
    if (term.length < 3 || isCommonWord(term)) continue;
    
    // Check if term looks like a column name but doesn't exist
    if (looksLikeColumnName(term) && !columnNames.includes(term)) {
      const suggestion = findClosestColumn(term, table.columns);
      if (suggestion && suggestion.distance <= 3) {
        mismatches.push({
          mentioned: term,
          suggestion: suggestion.column,
          confidence: 1 - (suggestion.distance / 5),
        });
      }
    }
  }
  
  return mismatches;
}

function isCommonWord(word: string): boolean {
  const commonWords = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can',
    'show', 'list', 'get', 'find', 'what', 'how', 'why', 'where',
    'with', 'from', 'that', 'have', 'has', 'this', 'will', 'your',
    'more', 'than', 'less', 'each', 'every', 'most', 'some', 'any',
  ]);
  return commonWords.has(word);
}

function looksLikeColumnName(term: string): boolean {
  // Column names often have underscores or are snake_case
  return /^[a-z][a-z0-9_]*$/.test(term) && term.length >= 3;
}

function findClosestColumn(
  term: string,
  columns: { name: string }[]
): { column: string; distance: number } | null {
  let closest: { column: string; distance: number } | null = null;
  
  for (const col of columns) {
    const distance = levenshteinDistance(term, col.name.toLowerCase());
    if (!closest || distance < closest.distance) {
      closest = { column: col.name, distance };
    }
  }
  
  return closest;
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[b.length][a.length];
}

// Format table info for LLM prompt
export function formatTableForPrompt(table: TableSchema): string {
  const columns = table.columns
    .map(col => {
      const attrs: string[] = [col.type];
      if (!col.nullable) attrs.push('NOT NULL');
      if (col.isPrimaryKey) attrs.push('PRIMARY KEY');
      if (col.isForeignKey) attrs.push('FOREIGN KEY');
      return `  - ${col.name}: ${attrs.join(', ')}`;
    })
    .join('\n');

  return `Table: ${table.tableName}
${table.description ? `Description: ${table.description}` : ''}
Row Count: ${table.rowCount.toLocaleString()}
Columns:
${columns}`;
}

// Build context for multi-table queries
export function buildMultiTableContext(
  tables: { schema: TableSchema; score: number }[]
): string {
  return tables
    .map((t, i) => `### Table ${i + 1} (relevance: ${t.score.toFixed(1)})\n${formatTableForPrompt(t.schema)}`)
    .join('\n\n');
}
