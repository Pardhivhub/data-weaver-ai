import { IntentClassification, IntentType } from '@/types/rag';

// SQL intent keywords - data retrieval patterns
const SQL_KEYWORDS = [
  'show', 'list', 'get', 'fetch', 'retrieve', 'find',
  'rows', 'records', 'entries', 'items', 'data',
  'count', 'how many', 'total', 'number of',
  'average', 'avg', 'mean', 'sum', 'total',
  'max', 'maximum', 'min', 'minimum',
  'greater than', 'less than', 'between', 'equal to',
  'select', 'where', 'order by', 'group by',
  'top', 'first', 'last', 'recent', 'latest', 'oldest',
  'all', 'every', 'each',
  'filter', 'sort', 'limit'
];

// Analysis intent keywords - reasoning patterns
const ANALYSIS_KEYWORDS = [
  'why', 'reason', 'cause', 'because',
  'relation', 'relationship', 'connected', 'linked',
  'affect', 'effect', 'impact', 'influence',
  'correlation', 'correlate', 'associated',
  'trend', 'pattern', 'tendency',
  'compare', 'comparison', 'versus', 'vs', 'difference',
  'increase', 'decrease', 'growth', 'decline',
  'explain', 'describe', 'tell me about', 'what is',
  'analyze', 'analysis', 'insight', 'understand',
  'predict', 'forecast', 'expect',
  'significance', 'important', 'meaning'
];

function countKeywordMatches(text: string, keywords: string[]): { count: number; matched: string[] } {
  const lowerText = text.toLowerCase();
  const matched: string[] = [];
  let count = 0;
  
  for (const keyword of keywords) {
    if (lowerText.includes(keyword.toLowerCase())) {
      count++;
      matched.push(keyword);
    }
  }
  
  return { count, matched };
}

export function detectIntent(question: string): IntentClassification {
  const sqlMatch = countKeywordMatches(question, SQL_KEYWORDS);
  const analysisMatch = countKeywordMatches(question, ANALYSIS_KEYWORDS);
  
  const totalMatches = sqlMatch.count + analysisMatch.count;
  
  if (totalMatches === 0) {
    // Default to SQL for simple queries like "users" or "orders"
    return {
      type: 'SQL',
      confidence: 0.5,
      keywords: []
    };
  }
  
  const sqlRatio = sqlMatch.count / totalMatches;
  const analysisRatio = analysisMatch.count / totalMatches;
  
  let type: IntentType;
  let confidence: number;
  let keywords: string[];
  
  if (sqlRatio > analysisRatio) {
    type = 'SQL';
    confidence = Math.min(0.95, 0.5 + (sqlRatio * 0.5));
    keywords = sqlMatch.matched;
  } else if (analysisRatio > sqlRatio) {
    type = 'ANALYSIS';
    confidence = Math.min(0.95, 0.5 + (analysisRatio * 0.5));
    keywords = analysisMatch.matched;
  } else {
    // Equal matches - prefer SQL for data queries
    type = 'SQL';
    confidence = 0.6;
    keywords = [...sqlMatch.matched, ...analysisMatch.matched];
  }
  
  return { type, confidence, keywords };
}

export function getIntentLabel(intent: IntentClassification): string {
  if (intent.type === 'SQL') {
    return 'Data Query';
  } else if (intent.type === 'ANALYSIS') {
    return 'Analysis';
  }
  return 'Unknown';
}

export function getIntentDescription(intent: IntentClassification): string {
  if (intent.type === 'SQL') {
    return 'This question will be answered by querying the database directly.';
  } else if (intent.type === 'ANALYSIS') {
    return 'This question requires analytical reasoning based on the data structure.';
  }
  return 'Intent could not be determined.';
}
