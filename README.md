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

### 2. Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**Database Configuration**:
*   **PostgreSQL**: Create a `.env` file in `backend/` with:
    ```env
    DATABASE_URL=postgresql://user:password@localhost:5432/your_db_name
    ```
*   **SQLite**: Default fallback. The app uses `backend/triniti_db.sqlite`. You can copy your own SQLite file there.

### 3. Frontend Setup
Open a new terminal in the project root:
```bash
npm install
```

## 🏃‍♂️ Running the Application

### Start Backend
In the `backend/` directory (with venv active):
```bash
python main.py
```
*Server runs at `http://localhost:8000`*

### Start Frontend
In the project root:
```bash
npm run dev
```
