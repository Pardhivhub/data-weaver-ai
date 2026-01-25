import { TableSchema, ColumnInfo } from '@/types/rag';

// Schema indexer that can handle any number of tables
export interface SchemaIndex {
  schemas: TableSchema[];
  indexedAt: Date;
  totalTables: number;
  totalColumns: number;
  totalRows: number;
}

// Build search-optimized index for RAG retrieval
export function buildSchemaIndex(schemas: TableSchema[]): SchemaIndex {
  let totalColumns = 0;
  let totalRows = 0;

  for (const schema of schemas) {
    totalColumns += schema.columns.length;
    totalRows += schema.rowCount;
  }

  return {
    schemas: schemas.filter(s => s.rowCount > 0), // Skip ghost tables
    indexedAt: new Date(),
    totalTables: schemas.length,
    totalColumns,
    totalRows,
  };
}

// Generate embeddings-ready text for each schema
export function schemaToSearchableText(schema: TableSchema): string {
  const parts: string[] = [
    `Table: ${schema.tableName}`,
    schema.description ? `Description: ${schema.description}` : '',
    schema.domain ? `Domain: ${schema.domain}` : '',
    `Columns: ${schema.columns.map(c => c.name).join(', ')}`,
    `Column details: ${schema.columns.map(c => 
      `${c.name} (${c.type}${c.isPrimaryKey ? ', primary key' : ''}${c.isForeignKey ? ', foreign key' : ''})`
    ).join('; ')}`,
    `Row count: ${schema.rowCount}`,
  ];
  
  return parts.filter(Boolean).join('. ');
}

// Calculate TF-IDF-like relevance score
export function calculateRelevanceScore(
  query: string,
  schema: TableSchema,
  allSchemas: TableSchema[]
): number {
  const queryTerms = tokenize(query);
  const schemaText = schemaToSearchableText(schema);
  const schemaTerms = tokenize(schemaText);
  
  let score = 0;
  const matchedTerms: string[] = [];
  
  for (const queryTerm of queryTerms) {
    // Direct table name match (highest weight)
    if (schema.tableName.toLowerCase().includes(queryTerm)) {
      score += 10;
      matchedTerms.push(queryTerm);
    }
    
    // Column name exact match (high weight)
    const columnMatch = schema.columns.find(c => 
      c.name.toLowerCase() === queryTerm ||
      c.name.toLowerCase().includes(queryTerm)
    );
    if (columnMatch) {
      score += 8;
      matchedTerms.push(queryTerm);
    }
    
    // Description/domain match (medium weight)
    if (schema.description?.toLowerCase().includes(queryTerm)) {
      score += 5;
      matchedTerms.push(queryTerm);
    }
    if (schema.domain?.toLowerCase().includes(queryTerm)) {
      score += 5;
      matchedTerms.push(queryTerm);
    }
    
    // General schema text match (low weight)
    if (schemaTerms.includes(queryTerm)) {
      score += 2;
    }
  }
  
  // IDF-like boost: prefer tables with unique matches
  const termFrequencyInOtherTables = allSchemas.filter(s => 
    s.tableName !== schema.tableName &&
    queryTerms.some(qt => schemaToSearchableText(s).toLowerCase().includes(qt))
  ).length;
  
  if (termFrequencyInOtherTables === 0 && score > 0) {
    score *= 1.5; // Boost unique matches
  }
  
  // Penalize very small tables slightly
  if (schema.rowCount < 10) {
    score *= 0.8;
  }
  
  // Boost tables with more data (logarithmic scale)
  if (schema.rowCount > 100) {
    score *= 1 + Math.log10(schema.rowCount) * 0.1;
  }
  
  return score;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, ' ')
    .split(/\s+/)
    .filter(term => term.length > 1);
}

// Semantic similarity using cosine similarity on character n-grams
export function semanticSimilarity(query: string, text: string): number {
  const queryNgrams = getNgrams(query.toLowerCase(), 3);
  const textNgrams = getNgrams(text.toLowerCase(), 3);
  
  if (queryNgrams.size === 0 || textNgrams.size === 0) return 0;
  
  let intersection = 0;
  for (const ngram of queryNgrams) {
    if (textNgrams.has(ngram)) intersection++;
  }
  
  return intersection / Math.sqrt(queryNgrams.size * textNgrams.size);
}

function getNgrams(text: string, n: number): Set<string> {
  const ngrams = new Set<string>();
  for (let i = 0; i <= text.length - n; i++) {
    ngrams.add(text.slice(i, i + n));
  }
  return ngrams;
}

// Advanced RAG retrieval with multi-signal ranking
export function retrieveRelevantSchemas(
  query: string,
  schemas: TableSchema[],
  maxResults: number = 5
): { schema: TableSchema; score: number; signals: string[] }[] {
  const results: { schema: TableSchema; score: number; signals: string[] }[] = [];
  
  for (const schema of schemas) {
    // Skip empty tables
    if (schema.rowCount === 0) continue;
    
    const signals: string[] = [];
    let totalScore = 0;
    
    // Signal 1: TF-IDF relevance
    const tfidfScore = calculateRelevanceScore(query, schema, schemas);
    if (tfidfScore > 0) {
      signals.push(`relevance: ${tfidfScore.toFixed(1)}`);
      totalScore += tfidfScore;
    }
    
    // Signal 2: Semantic similarity
    const semanticScore = semanticSimilarity(query, schemaToSearchableText(schema)) * 10;
    if (semanticScore > 0) {
      signals.push(`semantic: ${semanticScore.toFixed(1)}`);
      totalScore += semanticScore;
    }
    
    // Signal 3: Column type matching (for aggregation queries)
    const hasNumericColumns = schema.columns.some(c => 
      ['integer', 'decimal', 'float', 'number', 'numeric', 'bigint', 'int'].some(t => 
        c.type.toLowerCase().includes(t)
      )
    );
    if (hasNumericColumns && /count|sum|average|avg|total|max|min/i.test(query)) {
      signals.push('numeric columns');
      totalScore += 3;
    }
    
    // Signal 4: Date/time columns for temporal queries
    const hasDateColumns = schema.columns.some(c =>
      ['date', 'time', 'timestamp'].some(t => c.type.toLowerCase().includes(t))
    );
    if (hasDateColumns && /recent|last|today|yesterday|week|month|year|when|time/i.test(query)) {
      signals.push('temporal');
      totalScore += 3;
    }
    
    if (totalScore > 0) {
      results.push({ schema, score: totalScore, signals });
    }
  }
  
  // Sort by score descending
  results.sort((a, b) => b.score - a.score);
  
  return results.slice(0, maxResults);
}

// Export schema as JSON for persistence
export function exportSchemaIndex(index: SchemaIndex): string {
  return JSON.stringify(index, null, 2);
}

// Import schema from JSON
export function importSchemaIndex(json: string): SchemaIndex {
  const parsed = JSON.parse(json);
  return {
    ...parsed,
    indexedAt: new Date(parsed.indexedAt),
  };
}
