from fastapi import FastAPI, Depends, HTTPException, Body
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from .llm import LLMClient
from sqlalchemy import text
from . import models, schemas, database, crud
from typing import List
import os
import webbrowser
import time
import pydantic
from datetime import datetime
from .engine import LoopEngine
from .logger import logger

# ... (Previous code)

# Startup: Migration Check
# Since we don't have Alembic, we do a manual check for new columns
def check_and_migrate_db():
    db = database.SessionLocal()
    try:
        # Check for openrouter_api_key in settings
        try:
            db.execute(text("SELECT openrouter_api_key FROM settings LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding openrouter_api_key to settings table...")
            db.execute(text("ALTER TABLE settings ADD COLUMN openrouter_api_key VARCHAR"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (OpenRouter Key): {e}")

    try:
        # Check for deepseek_api_base in settings
        try:
            db.execute(text("SELECT deepseek_api_base FROM settings LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding deepseek_api_base to settings table...")
            db.execute(text("ALTER TABLE settings ADD COLUMN deepseek_api_base VARCHAR"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (DeepSeek API Base): {e}")

    try:
        # Check for openrouter_api_base in settings
        try:
            db.execute(text("SELECT openrouter_api_base FROM settings LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding openrouter_api_base to settings table...")
            db.execute(text("ALTER TABLE settings ADD COLUMN openrouter_api_base VARCHAR"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (OpenRouter API Base): {e}")

    try:
        # Check for available_models in settings
        try:
            db.execute(text("SELECT available_models FROM settings LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding available_models to settings table...")
            db.execute(text("ALTER TABLE settings ADD COLUMN available_models JSON DEFAULT '{}'"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Available Models): {e}")

    try:
        # Check for use_proxy in roles
        try:
            db.execute(text("SELECT use_proxy FROM roles LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding use_proxy to roles table...")
            db.execute(text("ALTER TABLE roles ADD COLUMN use_proxy BOOLEAN DEFAULT 0"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Use Proxy): {e}")

    try:
        # Check for is_demo in sessions
        try:
            db.execute(text("SELECT is_demo FROM sessions LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding is_demo to sessions table...")
            db.execute(text("ALTER TABLE sessions ADD COLUMN is_demo BOOLEAN DEFAULT 0"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Is Demo): {e}")

    try:
        # Check for is_summarizer in roles
        try:
            db.execute(text("SELECT is_summarizer FROM roles LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding is_summarizer to roles table...")
            db.execute(text("ALTER TABLE roles ADD COLUMN is_summarizer BOOLEAN DEFAULT 0"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Is Summarizer): {e}")

    try:
        # Check for speak_weight in roles
        try:
            db.execute(text("SELECT speak_weight FROM roles LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding speak_weight to roles table...")
            db.execute(text("ALTER TABLE roles ADD COLUMN speak_weight INTEGER DEFAULT 1"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Speak Weight): {e}")

    try:
        # Check for is_private_respondent in roles
        try:
            db.execute(text("SELECT is_private_respondent FROM roles LIMIT 1"))
        except Exception:
            logger.info("Migrating: Adding is_private_respondent to roles table...")
            db.execute(text("ALTER TABLE roles ADD COLUMN is_private_respondent BOOLEAN DEFAULT 0"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration Warning (Is Private Respondent): {e}")

    finally:
        db.close()

# Create Database Tables (will create if not exists, but won't update existing schemas)
models.Base.metadata.create_all(bind=database.engine)
check_and_migrate_db()

logger.info("=" * 60)
logger.info("AI开大会 Backend Starting...")
logger.info("=" * 60)

app = FastAPI()

# Start Loop Engine
engine = LoopEngine()
engine.start()
logger.info("Loop Engine started")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = database.SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Verify Model API
class VerifyModelRequest(pydantic.BaseModel):
    provider: str

@app.post("/api/verify-model")
def verify_model(request: VerifyModelRequest, db: Session = Depends(get_db)):
    settings = db.query(models.Settings).first()
    if not settings:
        raise HTTPException(status_code=400, detail="Settings not initialized")
    
    # Check if API key is configured for the provider
    if request.provider == 'openai' and not settings.openai_api_key:
        raise HTTPException(status_code=400, detail="OpenAI API Key未配置")
    elif request.provider == 'deepseek' and not settings.deepseek_api_key:
        raise HTTPException(status_code=400, detail="DeepSeek API Key未配置")
    elif request.provider == 'openrouter' and not settings.openrouter_api_key:
        raise HTTPException(status_code=400, detail="OpenRouter API Key未配置")
    
    client = LLMClient(settings)
    try:
        logger.info(f"Verifying {request.provider} API...")
        models_list = client.list_models(request.provider)
        logger.info(f"Successfully verified {request.provider}, found {len(models_list)} models")
        return {"status": "ok", "models": models_list}
    except Exception as e:
        logger.error(f"Verification failed for {request.provider}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

# Settings
@app.get("/api/settings", response_model=schemas.Settings)
def get_settings(db: Session = Depends(get_db)):
    settings = db.query(models.Settings).first()
    if not settings:
        settings = models.Settings(id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings

@app.put("/api/settings", response_model=schemas.Settings)
def update_settings(settings: schemas.SettingsCreate, db: Session = Depends(get_db)):
    db_settings = db.query(models.Settings).filter(models.Settings.id == 1).first()
    if not db_settings:
        db_settings = models.Settings(id=1, **settings.dict())
        db.add(db_settings)
    else:
        for key, value in settings.dict().items():
            setattr(db_settings, key, value)
    db.commit()
    db.refresh(db_settings)
    return db_settings

# Sessions
@app.post("/api/sessions", response_model=schemas.Session)
def create_session(session: schemas.SessionCreate, db: Session = Depends(get_db)):
    return crud.create_session(db, session)

@app.get("/api/sessions", response_model=List[schemas.Session])
def read_sessions(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_sessions(db, skip=skip, limit=limit)

@app.get("/api/sessions/{session_id}", response_model=schemas.Session)
def read_session(session_id: str, db: Session = Depends(get_db)):
    session = crud.get_session(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    
    logger.debug(f"[API] Returning session {session_id}:")
    logger.debug(f"[API] - Name: {session.name}")
    logger.debug(f"[API] - Messages count: {len(session.messages) if session.messages else 0}")
    if session.messages:
        for i, msg in enumerate(session.messages[-3:]):  # Log last 3 messages
            logger.debug(f"[API] - Message {i+1}: type={msg.type}, content_length={len(msg.content) if msg.content else 0}, has_markdown_headers={'#' in (msg.content or '')}")
    
    return session

@app.put("/api/sessions/{session_id}", response_model=schemas.Session)
@app.put("/api/sessions/{session_id}", response_model=schemas.Session)
def update_session(session_id: str, session: schemas.SessionUpdate, db: Session = Depends(get_db)):
    # Create a dict excluding None values to only update provided fields/
    update_data = session.dict(exclude_unset=True)
    logger.info(f"[API] Updating session {session_id}: {update_data}")
    result = crud.update_session_partial(db, session_id, update_data)
    logger.info(f"[API] Session updated, new status: {result.status if result else 'None'}")
    return result

@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: str, db: Session = Depends(get_db)):
    crud.delete_session(db, session_id)
    return {"status": "deleted"}

# Roles
@app.post("/api/sessions/{session_id}/roles", response_model=schemas.Role)
def create_role(session_id: str, role: schemas.RoleCreate, db: Session = Depends(get_db)):
    # Validate speak_weight range (1-5)
    if role.speak_weight is not None and (role.speak_weight < 1 or role.speak_weight > 5):
        raise HTTPException(status_code=400, detail="speak_weight must be between 1 and 5")
    
    return crud.create_role(db, role, session_id)

@app.put("/api/roles/{role_id}", response_model=schemas.Role)
def update_role(role_id: str, role: schemas.RoleUpdate, db: Session = Depends(get_db)):
    # Validate speak_weight range (1-5) if provided
    if role.speak_weight is not None and (role.speak_weight < 1 or role.speak_weight > 5):
        raise HTTPException(status_code=400, detail="speak_weight must be between 1 and 5")
    
    # Partial update
    update_data = role.dict(exclude_unset=True)
    return crud.update_role_partial(db, role_id, update_data)

@app.delete("/api/roles/{role_id}")
def delete_role(role_id: str, db: Session = Depends(get_db)):
    crud.delete_role(db, role_id)
    return {"status": "deleted"}

# Global Roles (V3)
@app.post("/api/global-roles", response_model=schemas.GlobalRole)
def create_global_role(role: schemas.GlobalRoleCreate, db: Session = Depends(get_db)):
    return crud.create_global_role(db, role)

@app.get("/api/global-roles", response_model=List[schemas.GlobalRole])
def read_global_roles(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_global_roles(db, skip=skip, limit=limit)

@app.put("/api/global-roles/{role_id}", response_model=schemas.GlobalRole)
def update_global_role(role_id: str, role: schemas.GlobalRoleCreate, db: Session = Depends(get_db)):
    return crud.update_global_role(db, role_id, role)

@app.delete("/api/global-roles/{role_id}")
def delete_global_role(role_id: str, db: Session = Depends(get_db)):
    crud.delete_global_role(db, role_id)
    return {"status": "deleted"}

# Messages
@app.get("/api/sessions/{session_id}/messages", response_model=List[schemas.Message])
def read_messages(session_id: str, db: Session = Depends(get_db)):
    messages = crud.get_messages(db, session_id)
    logger.debug(f"[API] Returning {len(messages)} messages for session {session_id}")
    for i, msg in enumerate(messages[:3]):  # Log first 3 messages
        logger.debug(f"[API] Message {i+1}: type={msg.type}, content_length={len(msg.content) if msg.content else 0}, preview={msg.content[:100] if msg.content else 'EMPTY'}")
    return messages

@app.post("/api/sessions/{session_id}/messages", response_model=schemas.Message)
def create_session_message(session_id: str, message: schemas.MessageCreate, db: Session = Depends(database.get_db)):
    logger.info(f"[API] Creating message for session {session_id}: type={message.type}, is_anchor={message.is_anchor}")
    result = crud.create_message(db, message, session_id)
    logger.info(f"[API] Message created with ID: {result.id}")
    return result


@app.delete("/api/sessions/{session_id}/messages")
def clear_session_messages(session_id: str, db: Session = Depends(database.get_db)):
    crud.delete_messages(db, session_id)
    return {"status": "ok"}

@app.delete("/api/messages/{message_id}")
def delete_message(message_id: str, db: Session = Depends(database.get_db)):
    """Delete a single message by ID"""
    success = crud.delete_message(db, message_id)
    if success:
        return {"status": "ok"}
    else:
        raise HTTPException(status_code=404, detail="Message not found")

@app.put("/api/messages/{message_id}")
def update_message(message_id: str, update_data: dict, db: Session = Depends(database.get_db)):
    return crud.update_message_partial(db, message_id, update_data)

@app.get("/api/test-proxy")
async def test_proxy(db: Session = Depends(get_db)):
    settings = db.query(models.Settings).first()
    if not settings or not settings.proxy_url:
        return {"status": "error", "message": "No proxy configured"}
    
    import httpx
    try:
        # Test connecting to a reliable external site via proxy
        async with httpx.AsyncClient(proxy=settings.proxy_url, timeout=10.0) as client:
            resp = await client.get("https://www.google.com", follow_redirects=True)
            if resp.status_code == 200:
                 return {"status": "ok", "message": "Proxy connection successful"}
            else:
                 return {"status": "error", "message": f"Proxy returned status {resp.status_code}"}
    except Exception as e:
        return {"status": "error", "message": f"Proxy connection failed: {str(e)}"}

from fastapi.responses import StreamingResponse
from .sse import stream_manager

@app.get("/api/events")
async def events():
    return StreamingResponse(stream_manager.connect(), media_type="text/event-stream")

@app.post("/api/demo")
def create_demo_session(db: Session = Depends(get_db)):
    import json
    
    # 1. Load Script
    if getattr(sys, 'frozen', False):
         script_path = os.path.join(sys._MEIPASS, "backend", "data", "demo_script.json")
    else:
         script_path = os.path.join(os.path.dirname(__file__), "data", "demo_script.json")
         
    if not os.path.exists(script_path):
        raise HTTPException(status_code=500, detail="Demo script not found")
        
    with open(script_path, "r", encoding="utf-8") as f:
        script = json.load(f)
        
    with open(script_path, "r", encoding="utf-8") as f:
        script = json.load(f)
        
    # 2. Check for existing Demo Session
    existing_session = db.query(models.Session).filter(models.Session.name == "TikTok IAP Demo").first()
    
    if existing_session:
        # Reset existing session
        # Clear messages
        db.query(models.Message).filter(models.Message.session_id == existing_session.id).delete()
        # Reset status
        existing_session.status = "stopped"
        existing_session.is_demo = True
        db.commit()
        return {"id": existing_session.id}
        
    # 3. Create Session if not exists
    # 3. Create Session if not exists
    session_data = schemas.SessionCreate(
        name="TikTok IAP Demo",
        master_prompt="演示模式：这是一个展示 AI 常识错误与纠错机制的演示。用户询问关于‘鲁迅与周树人’的关系，Role 1 会错误地认为他们是两个人，Role 2 会指出他们是同一人。",
        max_loops=2 # Allow 2 full rounds
    )
    new_session = crud.create_session(db, session_data)
    
    # Update is_demo flag manually
    new_session_db = db.query(models.Session).filter(models.Session.id == new_session.id).first()
    new_session_db.is_demo = True
    new_session_db.status = "stopped" # Wait for user to start
    db.commit()
    
    # 4. Create Roles from Script (Deduplicated)
    created_orders = set()
    for item in script:
        if item["order"] in created_orders:
            continue
            
        created_orders.add(item["order"])
        
        db_role = models.Role(
            session_id=new_session.id,
            name=item["role_name"],
            system_prompt="Demo Role", 
            model_provider="demo",
            model_name="demo-model",
            order_index=item["order"],
            avatar=item.get("avatar"), # Use avatar from script
            use_proxy=False
        )
        db.add(db_role)
    db.commit()
    
    return {"id": new_session.id}

    
    return {"id": new_session.id}

# Avatar API
@app.get("/api/avatars")
def get_avatars():
    if getattr(sys, 'frozen', False):
         # In frozen mode, try both locations
         avatars_dir = os.path.join(sys._MEIPASS, "frontend", "public", "avatars")
         if not os.path.exists(avatars_dir):
             # Fallback to dist/avatars (Vite copies public files to dist)
             avatars_dir = os.path.join(sys._MEIPASS, "frontend", "dist", "avatars")
    else:
         avatars_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "public", "avatars")
         if not os.path.exists(avatars_dir):
             # Fallback to dist/avatars
             avatars_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist", "avatars")
    
    if not os.path.exists(avatars_dir):
         return []
    
    files = [f for f in os.listdir(avatars_dir) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))]
    return sorted(files)

# Log API endpoints
from .log_manager import log_manager

@app.get("/api/logs")
def get_logs(limit: int = 100):
    """Get recent logs."""
    return {"logs": log_manager.get_logs(limit=limit)}

@app.delete("/api/logs")
def clear_logs():
    """Clear all logs."""
    log_manager.clear_logs()
    return {"status": "ok"}

@app.get("/api/logs/health")
def logs_health():
    """Health check for log viewer."""
    return {
        "status": "ok",
        "log_count": len(log_manager.logs),
        "timestamp": datetime.now().isoformat()
    }

# Static Files (Frontend)
import sys

if getattr(sys, 'frozen', False):
    # PyInstaller: Running as one-file executable
    # Use sys._MEIPASS for bundled resources
    bundle_dir = sys._MEIPASS
    frontend_dist = os.path.join(bundle_dir, "frontend", "dist")
    frontend_public_avatars = os.path.join(bundle_dir, "frontend", "public", "avatars")
    frontend_dist_avatars = os.path.join(bundle_dir, "frontend", "dist", "avatars")
else:
    # Development: Running from source
    frontend_dist = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist")
    frontend_public_avatars = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "public", "avatars")
    frontend_dist_avatars = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend", "dist", "avatars")

# Mount avatars explicitly to ensure they work even without build
# Try frontend/public/avatars first, then fallback to frontend/dist/avatars (Vite copies public files to dist)
if os.path.exists(frontend_public_avatars):
    app.mount("/avatars", StaticFiles(directory=frontend_public_avatars), name="avatars")
elif os.path.exists(frontend_dist_avatars):
    app.mount("/avatars", StaticFiles(directory=frontend_dist_avatars), name="avatars")

if os.path.exists(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
