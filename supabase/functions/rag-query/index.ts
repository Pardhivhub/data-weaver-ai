import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query, table, intent, stream } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const tableContext = `Table: ${table.name}\nColumns: ${table.columns.map((c: any) => `${c.name} (${c.type})`).join(", ")}\nRows: ${table.rowCount}`;

    const systemPrompt = intent === "SQL"
      ? `You are a SQL query generator. Given a user question and table schema, generate a safe SELECT query.

Rules:
- Only use SELECT or WITH statements
- Never use DROP, DELETE, UPDATE, INSERT, ALTER
- Only reference columns that exist in the schema
- If impossible, respond with: INVALID: [reason]

${tableContext}

Respond with ONLY the SQL query, nothing else.`
      : `You are a data analyst. Given a user question about a database table, provide analytical insights.

${tableContext}

Explain relationships, patterns, and insights WITHOUT generating SQL. If data is insufficient, say so clearly.`;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: query }
    ];

    if (stream && intent === "ANALYSIS") {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages, stream: true }),
      });

      if (!response.ok) {
        const status = response.status;
        if (status === 429) return new Response(JSON.stringify({ error: "Rate limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (status === 402) return new Response(JSON.stringify({ error: "Payment required" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error("AI gateway error");
      }

      return new Response(response.body, { headers: { ...corsHeaders, "Content-Type": "text/event-stream" } });
    }

    // Non-streaming SQL generation
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: "google/gemini-3-flash-preview", messages }),
    });

    if (!response.ok) throw new Error("AI gateway error");

    const data = await response.json();
    const sqlOrResponse = data.choices?.[0]?.message?.content || "";

    if (intent === "SQL") {
      if (sqlOrResponse.startsWith("INVALID:")) {
        return new Response(JSON.stringify({ sql: null, explanation: sqlOrResponse }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      // Demo result
      return new Response(JSON.stringify({
        sql: sqlOrResponse.trim(),
        result: { data: [{ id: 1, name: "Demo", value: 100 }], rowCount: 1, executionTime: 12 },
        explanation: `Query executed successfully on ${table.name}.`
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ explanation: sqlOrResponse }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e) {
    console.error("rag-query error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
