from pydantic import BaseModel
from typing import List, Optional, Dict
from datetime import datetime

# Settings
class SettingsBase(BaseModel):
    openai_api_key: Optional[str] = None
    openai_api_base: Optional[str] = None
    deepseek_api_key: Optional[str] = None
    deepseek_api_base: Optional[str] = None
    openrouter_api_key: Optional[str] = None
    openrouter_api_base: Optional[str] = None
    proxy_url: Optional[str] = None
    theme: str = "light"
    available_models: Optional[Dict[str, List[str]]] = {}

class SettingsCreate(SettingsBase):
    pass

class Settings(SettingsBase):
    id: int
    class Config:
        from_attributes = True

# Message
class MessageBase(BaseModel):
    content: str
    type: str # user, ai, system_injection
    is_anchor: bool = False
    role_id: Optional[str] = None

class MessageCreate(MessageBase):
    pass

class Message(MessageBase):
    id: str
    session_id: str
    created_at: datetime
    class Config:
        from_attributes = True

# Global Role
class GlobalRoleBase(BaseModel):
    name: str
    avatar: Optional[str] = None
    system_prompt: str
    model_provider: str
    model_name: str

class GlobalRoleCreate(GlobalRoleBase):
    pass

class GlobalRole(GlobalRoleBase):
    id: str

    class Config:
        from_attributes = True

# Role
class RoleBase(BaseModel):
    name: str
    avatar: Optional[str] = None
    system_prompt: str
    model_provider: str
    model_name: str
    use_proxy: bool = False
    order_index: int
    
    # New fields for advanced role interaction
    is_summarizer: bool = False
    speak_weight: int = 1
    is_private_respondent: bool = False

class RoleCreate(RoleBase):
    pass

class RoleUpdate(BaseModel):
    name: Optional[str] = None
    avatar: Optional[str] = None
    system_prompt: Optional[str] = None
    model_provider: Optional[str] = None
    model_name: Optional[str] = None
    use_proxy: Optional[bool] = None
    order_index: Optional[int] = None
    
    # New fields for advanced role interaction
    is_summarizer: Optional[bool] = None
    speak_weight: Optional[int] = None
    is_private_respondent: Optional[bool] = None

class Role(RoleBase):
    id: str
    session_id: str
    class Config:
        from_attributes = True

# Session
class SessionBase(BaseModel):
    name: str
    master_prompt: Optional[str] = None
    max_loops: int = 1
    status: str = "stopped"
    is_demo: bool = False

class SessionCreate(SessionBase):
    pass

class SessionUpdate(BaseModel):
    name: Optional[str] = None
    master_prompt: Optional[str] = None
    max_loops: Optional[int] = None
    status: Optional[str] = None

class Session(SessionBase):
    id: str
    created_at: datetime
    roles: List[Role] = []
    messages: List[Message] = []
    class Config:
        from_attributes = True
