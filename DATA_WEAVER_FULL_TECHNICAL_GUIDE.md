# Data Weaver AI: Comprehensive Technical Documentation

Data Weaver AI is an intelligent RAG (Retrieval-Augmented Generation) chatbot designed to interact with databases using natural language. This document provides a deep dive into its architecture, configuration, and implementation.

---

## 1. System Overview
**Data Weaver AI** acts as a bridge between human language and structured databases (PostgreSQL/SQLite). It allows non-technical users to:
-   **Ask questions** about their data (e.g., "What were the total sales yesterday?").
-   **Understand the data structure** (e.g., "What does the 'OEE' table contain?").
-   **Switch databases** dynamically via a web interface.

### Key Logic Flow:
1.  **User Input**: Receives a natural language question.
2.  **Intent Detection**: Classifies the query as `SQL` (data retrieval) or `ANALYSIS` (schema explanation).
3.  **Retrieval (RAG)**: Perfroms a vector search using `all-MiniLM-L6-v2` to find the 7 most relevant database tables.
4.  **Generation**: Uses **Llama 3.2 3B** (via Ollama) to generate the appropriate SQL or explanation based on the retrieved schema.
5.  **Execution**: Runs the SQL against the database and returns structured results to the UI.

---

## 2. Core Architecture & Files

### Backend (Python/FastAPI)
-   **`main.py`**: The entry point. Handles server startup, CORS configuration, and automatic `.env` loading.
-   **`rag_service.py`**: The "Brain". Contains the intent detector, the LLM prompt builder, and the logic to orchestrate the RAG flow.
-   **`schema_rag.py`**: Implements the local vector search. It creates embeddings for table schemas and performs similarity searches.
-   **`sql_executor.py`**: A unified database handler that supports both SQLite and PostgreSQL. It abstracts the connection logic.

### Frontend (React/TypeScript)
-   **`Index.tsx`**: The primary dashboard layout.
-   **`useRAGChat.ts`**: A custom React hook that manages the chat history, API calls to the backend, and streaming-like UI updates.
-   **`ConnectionPanel.tsx`**: Provides a UI for users to input new database connection strings and switch contexts on the fly.

---

## 3. Configuration & Deployment
The system is designed for **Cross-Host Deployment**, allowing the frontend, backend, and database to live on different machines.

### Environment Variables (`.env`)
-   **`VITE_API_URL`**: The URL where the Frontend finds the Backend.
-   **`DATABASE_URL`**: The connection string for the primary database (e.g., `postgresql://user:pass@192.168.1.10:5432/db`).
-   **`OLLAMA_URL`**: Point to where the LLM (Ollama) is running.

### Server Command
To allow cross-machine traffic, the backend must be started with:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

---

## 4. Full Code Reference

### **Backend: Core System (`rag_service.py`)**
```python
import os, requests, json
from app.services.schema_rag import SchemaRAG
from app.services.sql_executor import SQLExecutor
from dotenv import load_dotenv

# Load config
load_dotenv()
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
DATABASE_FILE = os.getenv("DATABASE_URL", "postgresql://user@localhost:5432/triniti_db")

def handle_query(query: str):
    # 1. Detect Intent (SQL vs ANALYSIS)
    intent = detect_intent(query)
    
    # 2. Vector Search for Tables
    rag_engine, sql_exec = get_instances()
    candidates = rag_engine.search(query, top_k=7)
    
    # 3. Build Prompt with Schema Context
    schemas_context = build_schema_context(candidates)
    
    # 4. Ask Llama
    if intent == "SQL":
        sql_prompt = generate_sql_prompt(schemas_context, query)
        raw_sql = ask_llama(sql_prompt)
        # 5. Execute and Return
        results = sql_exec.execute(raw_sql)
        return {"response": "Here results", "sql": raw_sql, "results": results}
```

### **Backend: Vector Search (`schema_rag.py`)**
```python
from sentence_transformers import SentenceTransformer
import numpy as np

class SchemaRAG:
    def __init__(self):
        self.model = SentenceTransformer("all-MiniLM-L6-v2")
        self.emb = {}

    def index(self, json_file):
        data = json.load(open(json_file))
        for t in data:
            # Combine names and descriptions for the search vector
            text = f"{t['table_name']} {' '.join(t['schema']['columns'])}"
            self.emb[t['table_name']] = self.model.encode(text)

    def search(self, query, top_k=3):
        q = self.model.encode(query)
        # Cosine similarity matching
        sims = [(k, np.dot(q, v)/norm) for k, v in self.emb.items()]
        return sorted(sims, key=lambda x: x[1], reverse=True)[:top_k]
```

### **Frontend: Chat Hook (`useRAGChat.ts`)**
```typescript
export const useRAGChat = ({ schemas, model }) => {
  const processQuery = async (query: string) => {
    const apiUrl = import.meta.env.VITE_API_URL;
    const response = await fetch(`${apiUrl}/api/chat`, {
      method: 'POST',
      body: JSON.stringify({ query })
    });
    const data = await response.json();
    // Update UI with data.response and data.results
  };
};
```

---

## 5. Security & Safety
-   **Read-Only**: The `SQLExecutor` is intended to be used with a read-only database user.
-   **SQL Sanitization**: Before execution, the LLM output is parsed to remove code fences and non-SQL commentary.
-   **Introspection**: The system generates its own schema index at runtime, ensuring it never queries tables that don't exist.
---

## 6. Deep Dive: Backend Execution Flow

When you ask a question like *"How many machines are in Plant 1?"*, the following **step-by-step** process happens in the backend (`rag_service.py`):

### Phase 1: Dynamic Introspection (The "Eye")
1.  **Startup**: The backend calls `get_all_schemas()`.
2.  **Detection**: It detects if you are using `sqlite` or `postgresql`.
3.  **Introspection**:
    -   **Postgres**: Queries `information_schema.columns` and `pg_catalog.pg_tables`.
    -   **SQLite**: Queries `sqlite_master` and runs `PRAGMA table_info`.
4.  **Metadata Capture**: It fetches **Real-time Row Counts** for every table to help the AI understand which tables are "important" (filled with data) and which are "empty".
5.  **Artifact Creation**: It writes this raw structure to `synthetic_schemas.json`.

### Phase 2: Knowledge Indexing (The "Memory")
1.  **Embedding Generation**: The `SchemaRAG` class uses the `SentenceTransformer` (MiniLM) model.
2.  **Indexing**: It creates a "vector" (a mathematical coordinate) for every table description. These coordinates are stored in memory (`self.emb`).
3.  **Preparation**: This happens in **milliseconds**, making the AI ready to search thousands of tables instantly.

### Phase 3: Query Orchestration (The "Logic")
1.  **Intent Classification**:
    -   Does the query contain "Count", "Sum", or "Select"? -> **SQL Intent**.
    -   Does it contain "Why", "Relation", or "Explain"? -> **ANALYSIS Intent**.
2.  **Vector Search**: The query is converted into a vector and compared to the table vectors. The **top 7 tables** are selected.
3.  **Prompt Engineering**: A massive prompt (approx 1000+ words) is built. It includes:
    -   A strict **Role Definition** (Expert SQL Writer).
    -   The **Retrieved Schema** of the 7 tables.
    -   A **Relationship Guide** (Foreign keys and common JOIN paths).
    -   **Few-Shot Examples** (Examples of similar questions and correct answers).

### Phase 4: AI Generation & Cleanup (The "Action")
1.  **Ollama Request**: The prompt is sent to your local Ollama instance running `llama3.2:3b`.
2.  **SQL Parsing**: The raw text from the AI is "cleaned". We strip away markdown fences (```sql) and ensure only the raw query remains.
3.  **Execution**: The clean SQL is sent to `SQLExecutor`. 
4.  **Validation**: If the SQL fails (e.g., bad column name), the error is caught and shown to the user gracefully.

---

## 7. Performance & Optimization Tips
-   **Local LLM**: Since this runs locally on your laptop (via Ollama), no data ever leaves your computer.
-   **Parallelism**: `os.environ["TOKENIZERS_PARALLELISM"] = "false"` is set to prevent memory conflicts during AI processing.
-   **Dynamic Sync**: If you add a new table to your database, you don't need to change any code. Just restart the backend or hit "Refresh" in the UI, and the AI will "discover" the new table automatically.
