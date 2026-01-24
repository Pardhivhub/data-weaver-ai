import { TableSchema, SchemaMatch } from '@/types/rag';

// Simple TF-IDF-like scoring for schema matching
export function matchSchemas(query: string, schemas: TableSchema[], maxResults: number = 5): SchemaMatch[] {
  const queryTerms = tokenize(query);
  const matches: SchemaMatch[] = [];
  
  for (const schema of schemas) {
    // Skip empty tables
    if (schema.rowCount === 0) continue;
    
    const schemaText = buildSchemaText(schema);
    const schemaTerms = tokenize(schemaText);
    
    const { score, matchedTerms } = calculateMatchScore(queryTerms, schemaTerms, schema);
    
    if (score > 0) {
      matches.push({
        table: schema,
        confidence: Math.min(score / 10, 1), // Normalize to 0-1
        matchedTerms
      });
    }
  }
  
  // Sort by confidence descending
  matches.sort((a, b) => b.confidence - a.confidence);
  
  return matches.slice(0, maxResults);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, ' ')
    .split(/\s+/)
    .filter(term => term.length > 1);
}

function buildSchemaText(schema: TableSchema): string {
  const parts = [
    schema.tableName,
    schema.description || '',
    schema.domain || '',
    ...schema.columns.map(col => `${col.name} ${col.description || ''}`),
  ];
  return parts.join(' ');
}

function calculateMatchScore(
  queryTerms: string[],
  schemaTerms: string[],
  schema: TableSchema
): { score: number; matchedTerms: string[] } {
  let score = 0;
  const matchedTerms: string[] = [];
  const schemaTermSet = new Set(schemaTerms);
  
  for (const queryTerm of queryTerms) {
    // Exact match in schema terms
    if (schemaTermSet.has(queryTerm)) {
      score += 3;
      matchedTerms.push(queryTerm);
      continue;
    }
    
    // Partial match (substring)
    for (const schemaTerm of schemaTerms) {
      if (schemaTerm.includes(queryTerm) || queryTerm.includes(schemaTerm)) {
        score += 1.5;
        matchedTerms.push(queryTerm);
        break;
      }
    }
    
    // Table name exact match gets bonus
    if (schema.tableName.toLowerCase() === queryTerm) {
      score += 5;
    }
    
    // Column name exact match
    const columnMatch = schema.columns.find(
      col => col.name.toLowerCase() === queryTerm
    );
    if (columnMatch) {
      score += 4;
      matchedTerms.push(queryTerm);
    }
  }
  
  // Boost for row count (more data = more useful)
  if (schema.rowCount > 1000) score *= 1.1;
  if (schema.rowCount > 10000) score *= 1.2;
  
  return { score, matchedTerms: [...new Set(matchedTerms)] };
}

export function getSchemaSummary(schema: TableSchema): string {
  const columnNames = schema.columns.slice(0, 5).map(c => c.name).join(', ');
  const moreColumns = schema.columns.length > 5 ? ` (+${schema.columns.length - 5} more)` : '';
  
  return `${schema.tableName}: ${columnNames}${moreColumns} (${schema.rowCount.toLocaleString()} rows)`;
}

export function formatSchemaForPrompt(schema: TableSchema): string {
  const columns = schema.columns
    .map(col => `  - ${col.name} (${col.type})${col.nullable ? '' : ' NOT NULL'}`)
    .join('\n');
    
  return `Table: ${schema.tableName}
Columns:
${columns}
Row Count: ${schema.rowCount}
${schema.description ? `Description: ${schema.description}` : ''}`;
}
