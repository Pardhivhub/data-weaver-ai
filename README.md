# Data Weaver AI 🕸️🤖

Data Weaver AI is an intelligent RAG (Retrieval-Augmented Generation) chatbot designed to interact with your database using natural language. It allows users to query data, analyze schemas, and generate SQL queries automatically without writing a single line of code.

![Status](https://img.shields.io/badge/Status-Active-success)
![Stack](https://img.shields.io/badge/Stack-FastAPI%20%7C%20React%20%7C%20Llama%203.2-blue)

## 🚀 Key Features

*   **Text-to-SQL**: Converts natural language questions (e.g., "Total good bags for Machine 1?") into valid SQL queries.
*   **Schema RAG**: Uses vector search to identify relevant tables and columns dynamically.
*   **Analysis Mode**: Explains database schemas and terms (e.g., "What is EGA?") instead of just running queries.
*   **Dynamic Introspection**: Automatically detects schema changes on startup—no manual extraction required.
*   **Multi-Database Support**: Seamlessly switches between PostgreSQL and SQLite.
*   **Safe Execution**: Read-only permission enforcement and query validation.
*   **Centralized Configuration**: Easily connect across different laptops using environment variables.

## 🛠️ Tech Stack

*   **Backend**: Python 3.9+, FastAPI, Uvicorn
*   **Frontend**: React (Vite), TypeScript, Tailwind CSS
*   **AI/LLM**: Ollama (running Llama 3.2 3B), SentenceTransformers (`all-MiniLM-L6-v2`)
*   **Database**: PostgreSQL (Production), SQLite (Development/Fallback)

## 📦 Installation & Setup

### Prerequisites
1.  **Python 3.9+**
2.  **Node.js & npm**
3.  **Ollama**: Installed and running locally.
    *   Pull the model: `ollama pull llama3.2:3b`

### 1. Clone the Repository
```bash
git clone <repository-url>
cd data-weaver-ai
```

### 2. Configuration
Create a `.env` file in the root directory (based on `.env.example`):
```env
# Backend API URL (use your IP for cross-laptop access)
VITE_API_URL=http://localhost:8000

# Database connection string
DATABASE_URL=postgresql://user:password@localhost:5432/your_db_name
```

### 3. Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 4. Frontend Setup
In the project root:
```bash
npm install
```

## 🏃‍♂️ Running the Application

### Start Backend
In the `backend/` directory (with venv active):
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```
*Note: Using `--host 0.0.0.0` allows other laptops to connect to your backend.*

### Start Frontend
In the project root:
```bash
npm run dev
```

*App runs at `http://localhost:5173`*

## 🧠 Architecture Overview

1.  **Schema Indexing**: On startup, `rag_service.py` connects to the DB, fetches all table schemas, and creates vector embeddings using `SchemaRAG`.
2.  **Query Processing**:
    *   **Intent Detection**: Classifies queries as `SQL` or `ANALYSIS`.
    *   **Retrieval**: Finds the top relevant tables using vector similarity.
    *   **Prompting**: Constructs a strict prompt for Llama 3.2 with schema context and rules.
    *   **Execution**: Validates and runs the SQL (if successful) or returns the analysis.

## ⚠️ Troubleshooting

*   **"Connection Refused" to LLM**: Ensure Ollama is running (`ollama serve`).
*   **"Table not found"**: Restart the backend to refresh the schema cache if you added new tables.
*   **"I couldn't generate valid SQL"**: Try rephrasing the question to be more specific or check if the table exists in the schema explorer.

## 📝 License
Proprietary / Internal Use Only.
