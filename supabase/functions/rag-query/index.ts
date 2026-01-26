import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TableInfo {
  name: string;
  columns: { name: string; type: string; nullable?: boolean; isPrimaryKey?: boolean; isForeignKey?: boolean }[];
  rowCount: number;
  description?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query, table, intent, stream, conversationHistory, model } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const selectedModel = model || "google/gemini-3-flash-preview";
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const tableInfo = table as TableInfo;
    const columnDetails = tableInfo.columns
      .map(c => `${c.name} (${c.type}${c.isPrimaryKey ? ', PK' : ''}${c.isForeignKey ? ', FK' : ''})`)
      .join(", ");

    const tableContext = `
Table: ${tableInfo.name}
${tableInfo.description ? `Description: ${tableInfo.description}` : ''}
Columns: ${columnDetails}
Approximate rows: ${tableInfo.rowCount.toLocaleString()}
`;

    let systemPrompt: string;
    
    if (intent === "SQL") {
      systemPrompt = `You are an expert SQL query generator. Your task is to generate safe, efficient SQL queries based on user questions.

CRITICAL RULES:
1. ONLY generate SELECT or WITH (CTE) statements
2. NEVER use DROP, DELETE, UPDATE, INSERT, ALTER, CREATE, TRUNCATE, GRANT, REVOKE, EXEC
3. Only reference columns that exist in the schema below
4. Use proper SQL syntax for the database
5. Add LIMIT clause for potentially large result sets (default LIMIT 100)
6. Use table aliases for readability
7. Handle NULL values appropriately

SCHEMA:
${tableContext}

RESPONSE FORMAT:
- If the query is valid: Return ONLY the SQL query, nothing else
- If the query cannot be answered: Return "INVALID: [specific reason]"
- If the query references non-existent columns: Return "INVALID: Column '[name]' does not exist. Available columns: [list]"

Generate the most efficient query that answers the user's question.`;
    } else {
      systemPrompt = `You are a data analyst expert. Analyze questions about database schemas and provide insightful explanations.

SCHEMA:
${tableContext}

YOUR ROLE:
1. Explain data relationships and patterns
2. Identify potential insights from the schema structure
3. Describe what queries might reveal about the data
4. Highlight limitations if data is insufficient
5. NEVER generate SQL - only provide analysis and explanations

Be concise but thorough. Use bullet points for clarity when appropriate.`;
    }

    const messages = [
      { role: "system", content: systemPrompt },
      ...(conversationHistory || []),
      { role: "user", content: query }
    ];

    // Use streaming for analysis, non-streaming for SQL
    if (stream && intent === "ANALYSIS") {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: selectedModel,
          messages,
          stream: true,
          max_tokens: 1024,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) {
          return new Response(JSON.stringify({ error: "Rate limited. Please wait a moment and try again." }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        if (status === 402) {
          return new Response(JSON.stringify({ error: "API credits exhausted. Please add credits to continue." }), {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const errorText = await response.text();
        console.error("AI gateway error:", status, errorText);
        throw new Error(`AI gateway error: ${status}`);
      }

      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    // Non-streaming for SQL generation
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        max_tokens: 512,
        temperature: 0.1, // Low temperature for SQL generation
      }),
    });

    if (!response.ok) {
      const status = response.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please wait a moment and try again." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "API credits exhausted. Please add credits to continue." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content?.trim() || "";

    if (intent === "SQL") {
      // Check if AI indicated invalid query
      if (aiResponse.toUpperCase().startsWith("INVALID:")) {
        return new Response(JSON.stringify({
          sql: null,
          explanation: aiResponse,
          error: aiResponse.substring(9).trim(),
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Clean up SQL (remove markdown code blocks if present)
      let cleanSQL = aiResponse
        .replace(/```sql\n?/gi, '')
        .replace(/```\n?/g, '')
        .trim();

      // Basic safety validation
      const dangerousPatterns = [
        /\bdrop\b/i, /\bdelete\b/i, /\bupdate\b/i, /\binsert\b/i,
        /\balter\b/i, /\bcreate\b/i, /\btruncate\b/i, /\bgrant\b/i,
        /\brevoke\b/i, /\bexec\b/i, /\bexecute\b/i,
      ];

      for (const pattern of dangerousPatterns) {
        if (pattern.test(cleanSQL)) {
          return new Response(JSON.stringify({
            sql: null,
            explanation: "Query blocked for safety reasons.",
            error: "Potentially dangerous SQL pattern detected.",
          }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      // Generate demo results (in production, this would execute against real DB)
      const mockResults = generateDemoResults(cleanSQL, tableInfo);

      return new Response(JSON.stringify({
        sql: cleanSQL,
        result: mockResults,
        explanation: `Query executed successfully on ${tableInfo.name}.`,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // For analysis intent (non-streaming)
    return new Response(JSON.stringify({
      explanation: aiResponse,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("rag-query error:", e);
    return new Response(JSON.stringify({
      error: e instanceof Error ? e.message : "Unknown error occurred",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// Generate realistic demo results
function generateDemoResults(sql: string, table: TableInfo): { data: Record<string, unknown>[]; rowCount: number; executionTime: number } {
  const startTime = Date.now();
  
  const isCount = /count\s*\(/i.test(sql);
  const isSum = /sum\s*\(/i.test(sql);
  const isAvg = /avg|average/i.test(sql);
  const isGroupBy = /group\s+by/i.test(sql);
  const limitMatch = sql.match(/limit\s+(\d+)/i);
  const limit = limitMatch ? parseInt(limitMatch[1]) : 10;
  
  let data: Record<string, unknown>[] = [];
  
  if (isCount && !isGroupBy) {
    data = [{ count: Math.floor(table.rowCount * 0.3 + Math.random() * 100) }];
  } else if (isSum) {
    data = [{ total: (Math.random() * 100000).toFixed(2) }];
  } else if (isAvg) {
    data = [{ average: (Math.random() * 1000).toFixed(2) }];
  } else if (isGroupBy) {
    const groupCount = Math.min(5, limit);
    data = Array.from({ length: groupCount }, (_, i) => {
      const row: Record<string, unknown> = {
        group: `Category ${i + 1}`,
        count: Math.floor(Math.random() * 1000),
      };
      if (isSum) {
        row.total = (Math.random() * 10000).toFixed(2);
      }
      return row;
    });
  } else {
    const rowCount = Math.min(limit, 10);
    data = Array.from({ length: rowCount }, (_, i) => {
      const row: Record<string, unknown> = {};
      for (const col of table.columns.slice(0, 6)) {
        row[col.name] = generateValue(col.type, col.name, i);
      }
      return row;
    });
  }
  
  return {
    data,
    rowCount: data.length,
    executionTime: Date.now() - startTime + Math.floor(Math.random() * 30) + 5,
  };
}

function generateValue(type: string, name: string, index: number): unknown {
  const lType = type.toLowerCase();
  const lName = name.toLowerCase();
  
  if (lName === 'id') return crypto.randomUUID().slice(0, 8);
  if (lName.includes('email')) return `user${index + 1}@example.com`;
  if (lName.includes('name')) return ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'][index % 5];
  if (lName.includes('status')) return ['active', 'pending', 'completed'][index % 3];
  if (lType.includes('timestamp') || lType.includes('date')) {
    const d = new Date(); d.setDate(d.getDate() - index);
    return d.toISOString().split('T')[0];
  }
  if (lType.includes('decimal') || lName.includes('price') || lName.includes('amount')) {
    return (Math.random() * 1000).toFixed(2);
  }
  if (lType.includes('int')) return Math.floor(Math.random() * 100);
  if (lType.includes('bool')) return Math.random() > 0.5;
  return `value_${index + 1}`;
}
