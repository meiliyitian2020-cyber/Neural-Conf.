from sqlalchemy import Column, Integer, String, Text, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.sqlite import JSON
import uuid
import datetime
from .database import Base

def generate_uuid():
    return str(uuid.uuid4())

class Settings(Base):
    __tablename__ = "settings"
    id = Column(Integer, primary_key=True, index=True) # Always 1
    openai_api_key = Column(String, nullable=True)
    openai_api_base = Column(String, nullable=True)
    deepseek_api_key = Column(String, nullable=True)
    deepseek_api_base = Column(String, nullable=True)
    openrouter_api_key = Column(String, nullable=True)
    openrouter_api_base = Column(String, nullable=True)
    available_models = Column(JSON, default={}) # Stores verified models: {"openai": [...], "deepseek": [...]}
    proxy_url = Column(String, nullable=True)
    theme = Column(String, default="light")

class GlobalRole(Base):
    __tablename__ = "global_roles"
    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, unique=True, index=True)
    avatar = Column(String, nullable=True)
    system_prompt = Column(Text)
    model_provider = Column(String, default="openai")
    model_name = Column(String, default="gpt-3.5-turbo")

class Session(Base):
    __tablename__ = "sessions"
    id = Column(String, primary_key=True, default=generate_uuid)
    name = Column(String, index=True)
    master_prompt = Column(Text, nullable=True)
    max_loops = Column(Integer, default=1)
    status = Column(String, default="stopped") # active, stopped
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    roles = relationship("Role", back_populates="session", cascade="all, delete-orphan")
    messages = relationship("Message", back_populates="session", cascade="all, delete-orphan")

class Role(Base):
    __tablename__ = "roles"
    id = Column(String, primary_key=True, default=generate_uuid)
    session_id = Column(String, ForeignKey("sessions.id"))
    name = Column(String)
    avatar = Column(String, nullable=True)
    system_prompt = Column(Text)
    model_provider = Column(String, default="openai")
    model_name = Column(String, default="gpt-3.5-turbo")
    use_proxy = Column(Boolean, default=False)
    order_index = Column(Integer)
    
    # New fields for advanced role interaction
    is_summarizer = Column(Boolean, default=False)
    speak_weight = Column(Integer, default=1)
    is_private_respondent = Column(Boolean, default=False)
    
    session = relationship("Session", back_populates="roles")
    messages = relationship("Message", back_populates="role")

class Message(Base):
    __tablename__ = "messages"
    id = Column(String, primary_key=True, default=generate_uuid)
    session_id = Column(String, ForeignKey("sessions.id"))
    role_id = Column(String, ForeignKey("roles.id"), nullable=True) # Null if user message
    content = Column(Text)
    type = Column(String) # user, ai, system_injection
    is_anchor = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    session = relationship("Session", back_populates="messages")
    role = relationship("Role", back_populates="messages")
