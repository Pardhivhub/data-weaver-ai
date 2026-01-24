import { SQLValidation, TableSchema } from '@/types/rag';

// Dangerous SQL patterns that must be blocked
const DANGEROUS_PATTERNS = [
  /\bdrop\b/i,
  /\bdelete\b/i,
  /\bupdate\b/i,
  /\binsert\b/i,
  /\balter\b/i,
  /\bcreate\b/i,
  /\btruncate\b/i,
  /\bgrant\b/i,
  /\brevoke\b/i,
  /\bexec\b/i,
  /\bexecute\b/i,
  /--/,  // SQL comments can be used for injection
  /;.*;/  // Multiple statements
];

// Allowed SQL patterns
const ALLOWED_PATTERNS = [
  /^\s*select\b/i,
  /^\s*with\b/i
];

export function validateSQL(sql: string, schemas: TableSchema[]): SQLValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Check for empty SQL
  if (!sql || sql.trim().length === 0) {
    return {
      isValid: false,
      isSafe: false,
      errors: ['SQL query is empty'],
      warnings: []
    };
  }
  
  // Check for dangerous patterns
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(sql)) {
      errors.push(`Dangerous SQL pattern detected: ${pattern.source}`);
    }
  }
  
  // Check if query starts with allowed pattern
  const startsWithAllowed = ALLOWED_PATTERNS.some(pattern => pattern.test(sql.trim()));
  if (!startsWithAllowed) {
    errors.push('Query must start with SELECT or WITH');
  }
  
  // Extract table names from SQL and validate against schemas
  const tableNames = extractTableNames(sql);
  const schemaTableNames = schemas.map(s => s.tableName.toLowerCase());
  
  for (const tableName of tableNames) {
    if (!schemaTableNames.includes(tableName.toLowerCase())) {
      warnings.push(`Table "${tableName}" not found in schema`);
    }
  }
  
  // Extract column names and validate
  const columnRefs = extractColumnReferences(sql);
  for (const { table, column } of columnRefs) {
    const schema = schemas.find(s => s.tableName.toLowerCase() === table?.toLowerCase());
    if (schema) {
      const columnExists = schema.columns.some(
        c => c.name.toLowerCase() === column.toLowerCase()
      );
      if (!columnExists) {
        const suggestion = findSimilarColumn(column, schema.columns.map(c => c.name));
        if (suggestion) {
          warnings.push(`Column "${column}" not found in "${table}". Did you mean "${suggestion}"?`);
        } else {
          warnings.push(`Column "${column}" not found in table "${table}"`);
        }
      }
    }
  }
  
  return {
    isValid: errors.length === 0,
    isSafe: errors.length === 0,
    errors,
    warnings
  };
}

function extractTableNames(sql: string): string[] {
  const tables: string[] = [];
  
  // Match FROM clause
  const fromMatch = sql.match(/\bfrom\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi);
  if (fromMatch) {
    for (const match of fromMatch) {
      const tableName = match.replace(/^from\s+/i, '').trim();
      if (tableName) tables.push(tableName);
    }
  }
  
  // Match JOIN clauses
  const joinMatch = sql.match(/\bjoin\s+([a-zA-Z_][a-zA-Z0-9_]*)/gi);
  if (joinMatch) {
    for (const match of joinMatch) {
      const tableName = match.replace(/^join\s+/i, '').trim();
      if (tableName) tables.push(tableName);
    }
  }
  
  return [...new Set(tables)];
}

function extractColumnReferences(sql: string): Array<{ table?: string; column: string }> {
  const refs: Array<{ table?: string; column: string }> = [];
  
  // Match table.column patterns
  const qualifiedMatch = sql.match(/\b([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\b/g);
  if (qualifiedMatch) {
    for (const match of qualifiedMatch) {
      const [table, column] = match.split('.');
      refs.push({ table, column });
    }
  }
  
  return refs;
}

function findSimilarColumn(target: string, columns: string[]): string | null {
  const targetLower = target.toLowerCase();
  
  // First try exact substring match
  for (const col of columns) {
    if (col.toLowerCase().includes(targetLower) || targetLower.includes(col.toLowerCase())) {
      return col;
    }
  }
  
  // Simple Levenshtein distance for typo detection
  let bestMatch: string | null = null;
  let bestDistance = Infinity;
  
  for (const col of columns) {
    const distance = levenshteinDistance(targetLower, col.toLowerCase());
    if (distance < bestDistance && distance <= 3) {
      bestDistance = distance;
      bestMatch = col;
    }
  }
  
  return bestMatch;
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

export function formatSQLForDisplay(sql: string): string {
  // Basic SQL formatting for display
  return sql
    .replace(/\bSELECT\b/gi, 'SELECT')
    .replace(/\bFROM\b/gi, '\nFROM')
    .replace(/\bWHERE\b/gi, '\nWHERE')
    .replace(/\bAND\b/gi, '\n  AND')
    .replace(/\bOR\b/gi, '\n  OR')
    .replace(/\bORDER BY\b/gi, '\nORDER BY')
    .replace(/\bGROUP BY\b/gi, '\nGROUP BY')
    .replace(/\bHAVING\b/gi, '\nHAVING')
    .replace(/\bLIMIT\b/gi, '\nLIMIT')
    .replace(/\bJOIN\b/gi, '\nJOIN')
    .replace(/\bLEFT JOIN\b/gi, '\nLEFT JOIN')
    .replace(/\bRIGHT JOIN\b/gi, '\nRIGHT JOIN')
    .replace(/\bINNER JOIN\b/gi, '\nINNER JOIN');
}
