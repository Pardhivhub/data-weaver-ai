from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from app.services.rag_service import handle_query, switch_database

router = APIRouter()

class ChatRequest(BaseModel):
    query: str

class ChatResponse(BaseModel):
    response: str
    sql: Optional[str] = None
    results: Optional[list] = None

class DatabaseSwitchRequest(BaseModel):
    connection_string: str

@router.post("/chat")
async def chat(request: ChatRequest):
    """
    Main chat endpoint that processes natural language queries
    """
    result = handle_query(request.query)
    return result  # Return complete result including intent field

@router.get("/schemas")
def get_schemas():
    from app.services.rag_service import get_all_schemas
    return get_all_schemas()

@router.post("/switch-database")
async def switch_db(request: DatabaseSwitchRequest):
    """
    Switch to a different database without restarting
    """
    try:
        success = switch_database(request.connection_string)
        if success:
            return {"status": "success", "message": f"Switched to database"}
        else:
            return {"status": "error", "message": "Failed to switch database"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
