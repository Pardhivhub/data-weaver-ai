import logging
import warnings
import os
import requests
import json
from typing import Dict, Any, List

# Suppress warnings
warnings.filterwarnings("ignore")
os.environ["TOKENIZERS_PARALLELISM"] = "false"

from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '..', '.env'))

# Local imports
from app.services.schema_rag import SchemaRAG
from app.services.sql_executor import SQLExecutor

# Configuration
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")

# Database connection string - modify this line to switch databases
DATABASE_FILE = "postgresql://postgres@localhost:5432/triniti_db"
SCHEMA_FILE = "synthetic_schemas.json"

# Global state
rag = None
executor = None
current_database = DATABASE_FILE


def get_all_schemas() -> List[Dict[str, Any]]:
    """
    Fetch schemas dynamically from the currently connected database using SQLExecutor
    """
    schemas = []
    
    # ⚠️ Force fresh connection to ensure we are using the latest DB
    # The global executor might be stale or not updated correctly in some race conditions
    print(f"🔄 Refreshing connection for schema fetch... Target: {current_database}", flush=True)
    try:
        sql_exec = SQLExecutor(current_database)
    except Exception as e:
        print(f"❌ Failed to connect for schema fetch: {e}")
        return []
    
    try:
        # Check DB Type
        is_postgres = hasattr(sql_exec, 'db_type') and sql_exec.db_type == 'postgresql'
        
        if is_postgres:
            # PostgreSQL Schema Fetching
            print("📊 Fetching PostgreSQL schemas...", flush=True)
            try:
                # Direct query for public tables
                tables = sql_exec.execute("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
                table_names = [t['table_name'] for t in tables]
            except Exception as e:
                print(f"⚠️ Error fetching from information_schema: {e}", flush=True)
                try:
                    # Fallback to pg_tables
                    tables = sql_exec.execute("SELECT tablename as table_name FROM pg_catalog.pg_tables WHERE schemaname = 'public'")
                    table_names = [t['table_name'] for t in tables]
                except Exception as e2:
                    print(f"⚠️ Error fetching from pg_tables: {e2}", flush=True)
                    table_names = []
            
            print(f"📄 Found tables: {table_names}", flush=True)
            
            for table in table_names:
                # Skip tables starting with pg_
                if table.startswith('pg_'): continue

                # Row Count
                try:
                    count_res = sql_exec.execute(f'SELECT COUNT(*) as count FROM "{table}"')
                    row_count = count_res[0]['count']
                except Exception as e:
                    print(f"⚠️ Error counting rows for {table}: {e}")
                    row_count = 0
                
                # Columns - Direct query
                try:
                    cols_res = sql_exec.execute(f"SELECT column_name, data_type FROM information_schema.columns WHERE table_name = '{table}'")
                    
                    columns = []
                    for col in cols_res:
                        columns.append({
                            "name": col['column_name'],
                            "type": col['data_type'],
                            "nullable": True, 
                            "isPrimaryKey": False
                        })
                    
                    schemas.append({
                        "tableName": table,
                        "description": f"Table containing {table} data",
                        "domain": "triniti_app",
                        "rowCount": row_count,
                        "columns": columns
                    })
                except Exception as e:
                    print(f"⚠️ Error fetching columns for {table}: {e}")
        else:
            # SQLite Schema Fetching
            # We need direct access to cursor/connection usually, but we can try via execute
            # However, SQLExecutor.conn is available
            import sqlite3
            cursor = sql_exec.conn.cursor()
            
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
            tables = [r[0] for r in cursor.fetchall()]
            
            for table in tables:
                try:
                    cursor.execute(f'SELECT COUNT(*) FROM "{table}"')
                    row_count = cursor.fetchone()[0]
                except:
                    row_count = 0
                
                cursor.execute(f'PRAGMA table_info("{table}")')
                cols_info = cursor.fetchall()
                
                columns = []
                for col in cols_info:
                    columns.append({
                        "name": col[1],
                        "type": col[2] or "TEXT",
                        "nullable": not col[3],
                        "isPrimaryKey": bool(col[5])
                    })
                
                schemas.append({
                    "tableName": table,
                    "description": f"Table containing {table} data",
                    "domain": "triniti_app",
                    "rowCount": row_count,
                    "columns": columns
                })
            
    except Exception as e:
        print(f"❌ Error fetching schemas from DB: {e}")
        return []
        
    return schemas

def get_instances():
    global rag, executor, current_database
    if rag is None:
        print("Initializing TRINITI AI Engine...")
        try:
            # 1. Connect to Database FIRST
            executor = SQLExecutor(current_database)
            
            # 2. Auto-Introspect Schema (Single Source of Truth)
            print("🔄 Introspecting database schema...")
            app_schemas = get_all_schemas() # Returns format used by Frontend
            
            # 3. Transform to RAG Format (SchemaRAG expectation)
            rag_schemas = []
            for s in app_schemas:
                rag_schemas.append({
                    "table_name": s["tableName"],
                    "schema": {
                        "columns": [col["name"] for col in s["columns"]] # Just names
                    },
                    "metadata": {
                        "description": s["description"],
                        "row_count": s["rowCount"]
                    }
                })
            
            # 4. Save to JSON for SchemaRAG to read
            # We keep the file as an artifact but overwrite it on every startup
            with open(SCHEMA_FILE, 'w') as f:
                json.dump(rag_schemas, f, indent=2)
                
            # 5. Initialize and Index RAG
            rag = SchemaRAG()
            rag.index(SCHEMA_FILE)
            
            print(f"System Ready. Indexed {len(rag_schemas)} tables.")
        except Exception as e:
            print(f"Initialization failed: {e}")
            raise e
    return rag, executor

def switch_database(new_db_string):
    """
    Switch to a different database without restarting the server
    """
    global rag, executor, current_database
    try:
        print(f"🔄 Switching database to: {new_db_string}")
        # Close existing connection
        if executor:
            executor.close()
        
        # Create new connection
        executor = SQLExecutor(new_db_string)
        current_database = new_db_string
        
        # 🔄 Re-index RAG with fresh schema
        print("📊 Re-indexing schemas for new database...")
        app_schemas = get_all_schemas()
        
        # Transform for RAG
        rag_schemas = []
        for s in app_schemas:
            rag_schemas.append({
                "table_name": s["tableName"],
                "schema": {
                    "columns": [col["name"] for col in s["columns"]]
                },
                "metadata": {
                    "description": s["description"],
                    "row_count": s["rowCount"]
                }
            })

        # Dump and Index
        temp_schema_file = "current_schemas.json"
        with open(temp_schema_file, 'w') as f:
            json.dump(rag_schemas, f, indent=2)
            
        rag = SchemaRAG() 
        rag.index(temp_schema_file)
        
        print(f"✅ Successfully switched to: {new_db_string} and re-indexed {len(schemas)} tables.")
        return True
    except Exception as e:
        print(f"❌ Failed to switch database: {e}")
        # Restore previous connection
        if current_database:
            try:
                executor = SQLExecutor(current_database)
            except:
                pass
        return False

# ==========================================
# 🧠 LLM CLIENT & HELPERS
# ==========================================
def ask_llama_raw(prompt):
    try:
        print(f"DEBUG: Asking Llama (Prompt len: {len(prompt)})")
        payload = {
            "model": "llama3.2:3b",  # Upgraded from 1b to 3b for better accuracy
            "prompt": prompt,
            "stream": False,
            "options": {
                "temperature": 0.1
            }
        }
        
        response = requests.post(
            OLLAMA_URL,
            json=payload,
            timeout=90
        )
        
        if response.status_code == 200:
            data = response.json()
            ans = data.get('response', '').strip()
            print(f"DEBUG: Llama Response (Len: {len(ans)}): {ans[:100]}...")
            return ans
        else:
            print(f"⚠️ LLM Error: {response.status_code} - {response.text}")
            return None
    except Exception as e:
        print(f"⚠️ Connection Error: {e}")
        return None

def clean_sql(sql_text):
    if not sql_text: return ""
    # 1. Extract content from between ```sql and ``` if present
    import re
    code_match = re.search(r"```sql\n?(.*?)\n?```", sql_text, re.DOTALL | re.IGNORECASE)
    if code_match:
        sql = code_match.group(1).strip()
    else:
        # Fallback: remove code fences if they're partial or weird
        sql = sql_text.replace("```sql", "").replace("```", "").strip()
    
    # 2. Extract ONLY until the first semicolon if there's trailing text outside fences
    # But ONLY if we didn't find clear code fences
    if not code_match and ";" in sql:
        sql = sql.split(";")[0] + ";"

    # 3. Strip comments
    lines = sql.split('\n')
    actual_sql = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith('--') or not stripped:
            continue
        actual_sql.append(line)
    
    return "\n".join(actual_sql).strip()

def detect_intent(question: str) -> str:
    q = question.lower()
    sql_keywords = ["count", "sum", "average", "avg", "max", "min", "show", "list", "get", "find", "select", "how many", "total"]
    if any(k in q for k in sql_keywords): return "SQL"
    
    analysis_keywords = ["why", "relation", "relationship", "affect", "effect", "correlation", "trend", "compare", "increase", "decrease", "explain", "what is", "define", "meaning"]
    if any(k in q for k in analysis_keywords): return "ANALYSIS"
    
    return "SQL"

def generate_strict_prompt(schemas_context, question, db_type='postgresql'):
    # Use triple quotes to avoid quote escaping issues in examples
    return (
        f"Role: Expert {db_type.upper()} Query Writer\n"
        f"Context (Database Schema):\n{schemas_context}\n"
        f"Relationship Guide (JOIN PATHS):\n"
        f"- To link Plants to OEE: gmiiot_plants -> gmiiot_lines (plant_id) -> line_machines (line_id) -> machines (machine_id) -> oee_details_data (machine_id)\n"
        f"- oee_details_data.machine_id = machines.id\n"
        f"- line_machines.machine_id = machines.id\n"
        f"- line_machines.line_id = gmiiot_lines.id\n"
        f"- gmiiot_lines.plant_id = gmiiot_plants.plant_id\n"
        f"\nQuestion: {question}\n\n"
        f"CRITICAL Rules:\n"
        f"1. MOST IMPORTANT: If user says 'machines', use the 'machines' table (NOT 'line_machines' or 'machine_grammage_summary'). If they say 'users', use 'users' table (NOT 'user_roles'). Always match the EXACT table name mentioned.\n"
        f"2. Return ONLY valid {db_type} SQL inside ```sql code blocks. NO explanations.\n"
        f"3. KEEP IT SIMPLE. Avoid complex subqueries unless absolutely necessary.\n"
        f"4. For time filters use: column_name >= NOW() - INTERVAL '2 days' (single quotes only!)\n"
        f"5. For LIKE patterns use: column_name LIKE '%text%' (single quotes only!)\n"
        f"6. Use LIMIT 10 for list queries unless user asks for a specific number.\n"
        f"7. For 'most recent' queries, use ORDER BY start_time DESC or end_time DESC (NOT creation_date).\n"
        f"8. ONLY use columns that are explicitly listed in the schema above.\n"
        f"9. For 'all' or 'list all' queries, do NOT add WHERE filters unless explicitly requested.\n"
        f"10. For 'newest' or 'latest' record queries, look for timestamp columns like: creation_date, created_date, created_at, start_time, end_time. Use ORDER BY [that_column] DESC.\n"
        f"11. When multiple similar tables exist (e.g., 'machines' vs 'line_machines'), prefer the main/primary table (e.g., 'machines' over 'line_machines').\n"
        f"12. Use DIRECT joins when possible. Example: customers.id = machines.customer_id (NOT customers -> line_machines -> machines).\n"
        f"13. DO NOT add meaningless WHERE clauses like 'WHERE column = TRUE OR column = FALSE' (always true!).\n"
        f"14. Match column names EXACTLY as shown in schema (case-sensitive: 'is_Admin' not 'is_admin').\n"
        f"15. POSTGRESQL GROUP BY: If you SELECT customer_name, you MUST include it in GROUP BY. Example: SELECT c.customer_name, COUNT(*) FROM customers c GROUP BY c.customer_name (NOT just c.id!).\n"
        f"16. PRIMARY KEYS: Do NOT assume all tables use 'id'. Check the schema! users table uses 'user_id', not 'id'. machines uses 'id'. roles uses 'id'. Always verify the exact column name.\n"
        f"17. PLANT-MACHINE QUERIES: For 'machines in Plant 1', use this EXACT pattern: SELECT m.machine_name FROM machines m JOIN line_machines lm ON m.id = lm.machine_id JOIN gmiiot_lines gl ON lm.line_id = gl.id JOIN gmiiot_plants gp ON gl.plant_id = gp.plant_id WHERE gp.plant_name LIKE '%Plant 1%'.\n"
        f"18. SIMPLE AGGREGATIONS: For 'total good bags', 'count of users', etc., use single table. Example: SELECT SUM(good_bags) FROM oee_details_data. Do NOT join unless filtering by another entity.\n"
        f"19. AMBIGUOUS QUERIES: If the user provides a short name like 'Customer 1' or 'Machine A' without a question, generally assume they want to find that entity. SELECT * FROM [table] WHERE name_column LIKE '%[Value]%'. Do not ask for clarification, just search.\n\n"
        f"FEW-SHOT EXAMPLES:\n"
        f"Q: Total good bags?\n"
        f"A: SELECT SUM(good_bags) FROM oee_details_data;\n"
        f"Q: List top 10 machines by ID\n"
        f"A: SELECT id FROM machines ORDER BY id DESC LIMIT 10;\n"
        f"Q: List all machines in Plant 1\n"
        f"A: SELECT m.machine_name FROM machines m JOIN line_machines lm ON m.id = lm.machine_id JOIN gmiiot_lines gl ON lm.line_id = gl.id JOIN gmiiot_plants gp ON gl.plant_id = gp.plant_id WHERE gp.plant_name LIKE '%Plant 1%';\n"
        f"Q: Customer 1\n"
        f"A: SELECT * FROM customers WHERE customer_name LIKE '%Customer 1%';\n"
    )

# ==========================================
# 🚀 MAIN HANDLER
# ==========================================
def handle_query(query: str) -> Dict[str, Any]:
    rag_engine, sql_exec = get_instances()
    
    # 0. Special Handling for Meta-Queries
    q_lower = query.lower()
    if "empty table" in q_lower or "tables with 0 rows" in q_lower or "tables are empty" in q_lower:
        schemas = get_all_schemas()
        empty_tables = [s['tableName'] for s in schemas if s.get('rowCount', 0) == 0]
        
        if not empty_tables:
            return {
                "response": "🎉 No tables are empty! All tables have data.",
                "sql": None,
                "results": None,
                "intent": "META"
            }
            
        return {
            "response": f"Found {len(empty_tables)} empty tables:\n" + "\n".join([f"- {t}" for t in empty_tables]),
            "sql": "-- Metadata query executed directly by system logic",
            "results": [{"table_name": t, "row_count": 0} for t in empty_tables],
            "intent": "META"
        }

    intent = detect_intent(query)
    
    # 1. Search for Relevant Tables (increased to 7 for better coverage)
    candidates = rag_engine.search(query, top_k=12)
    
    # Keyword Boosting: If query contains exact table name, boost its score
    query_lower = query.lower()
    boosted_candidates = []
    for table_name, score in candidates:
        # Check if table name appears in query (e.g., "machines", "users")
        if table_name.lower() in query_lower:
            boosted_score = min(score * 1.3, 1.0)  # 30% boost, capped at 1.0
            boosted_candidates.append((table_name, boosted_score))
        else:
            boosted_candidates.append((table_name, score))
    
    # Re-sort after boosting
    candidates = sorted(boosted_candidates, key=lambda x: x[1], reverse=True)
    
    # Fallback: Add missing tables mentioned in query
    schemas = get_all_schemas()
    for schema in schemas:
        tname = schema['tableName'].lower()
        if tname in query_lower and tname not in [c[0] for c in candidates]:
            candidates.append((schema['tableName'], 0.9))
    
    if not candidates:
        return {
            "response": "I couldn't find any relevant tables. Please verify database connection.",
            "sql": None, "results": None, "intent": "SQL", "rag_reasoning": []
        }
    
    
    # Store for response
    rag_reasoning = [{"table_name": c[0], "score": round(c[1], 4)} for c in candidates[:7]]

    # 2. Build Schema Context for multiple tables
    schemas_context = ""
    for table_name, score in candidates[:7]:
        schema = next((s for s in schemas if s['tableName'] == table_name), None)
        if schema:
            cols = [f"{c['name']} ({c['type']})" for c in schema['columns']]
            schemas_context += f"Table: {table_name}\nColumns: {', '.join(cols)}\n\n"
    
    if intent == "ANALYSIS":
        # Enhanced Prompt for Analysis
        prompt = (
            f"You are a helpful data assistant. Your job is to explain the database schema to the user.\n"
            f"User Question: {query}\n\n"
            f"Relevant Table Schemas:\n{schemas_context}\n\n"
            f"Instructions:\n"
            f"1. Explain what the user is asking about based ONLY on the table names and columns provided.\n"
            f"2. If the user asks 'What is [Term]', look for a table or column matching [Term] and explain its purpose.\n"
            f"3. Do NOT mention SQL queries.\n"
            f"4. If you cannot determine the answer, say 'I cannot determine the meaning from the schema alone.'\n\n"
            f"Analysis:"
        )

        explanation = ask_llama_raw(prompt)
        
        # Fallback if model fails or returns empty
        if not explanation or len(explanation.strip()) < 5:
            fallback_tables = ", ".join([c[0] for c in candidates[:3]]) if candidates else "None"
            return {
                "response": f"I couldn't generate a detailed analysis. Based on your query, these tables seem relevant: {fallback_tables}. The term you asked about likely relates to one of them.",
                "sql": None, "results": None, "intent": "ANALYSIS", "rag_reasoning": rag_reasoning
            }

        return {
            "response": explanation,
            "sql": None, "results": None, "intent": "ANALYSIS", "rag_reasoning": rag_reasoning
        }

    # 3. SQL Generation Path
    db_type = 'postgresql' if 'postgres' in current_database else 'sqlite'
    sql_prompt = generate_strict_prompt(schemas_context, query, db_type)
    raw_sql = ask_llama_raw(sql_prompt)
    generated_sql = clean_sql(raw_sql)
    
    if not generated_sql or not generated_sql.lower().startswith(("select", "with")):
         error_msg = "I couldn't generate a valid SQL query."
         if generated_sql and len(generated_sql.strip()) > 5:
             error_msg = f"I couldn't generate valid SQL. The model said: {generated_sql}"

         return {
            "response": error_msg,
            "sql": generated_sql,
            "results": None,
            "intent": "SQL",
            "rag_reasoning": rag_reasoning
        }

    # 4. Execution
    try:
        results = sql_exec.execute(generated_sql)
        best_table = candidates[0][0] if candidates else "database"
        return {
            "response": f"Here are the results from `{best_table}`.",
            "sql": generated_sql,
            "results": results,
            "intent": "SQL",
            "rag_reasoning": rag_reasoning
        }
    except Exception as e:
        return {
            "response": f"SQL Error: {str(e)}",
            "sql": generated_sql,
            "results": None,
            "intent": "SQL",
            "rag_reasoning": rag_reasoning
        }


