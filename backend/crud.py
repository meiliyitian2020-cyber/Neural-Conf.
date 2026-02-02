from sqlalchemy.orm import Session
from . import models, schemas

# Session
def get_session(db: Session, session_id: str):
    return db.query(models.Session).filter(models.Session.id == session_id).first()

def get_sessions(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Session).offset(skip).limit(limit).all()

def create_session(db: Session, session: schemas.SessionCreate):
    db_session = models.Session(**session.dict())
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return db_session

def update_session(db: Session, session_id: str, session_update: schemas.SessionCreate):
    db_session = get_session(db, session_id)
    if db_session:
        for key, value in session_update.dict(exclude_unset=True).items():
            setattr(db_session, key, value)
        db.commit()
        db.refresh(db_session)
    return db_session

def update_session_partial(db: Session, session_id: str, update_data: dict):
    db_session = get_session(db, session_id)
    if db_session:
        for key, value in update_data.items():
            setattr(db_session, key, value)
        db.commit()
        db.refresh(db_session)
    return db_session

def delete_session(db: Session, session_id: str):
    db_session = get_session(db, session_id)
    if db_session:
        db.delete(db_session)
        db.commit()
    return db_session

# Role
def create_role(db: Session, role: schemas.RoleCreate, session_id: str):
    db_role = models.Role(**role.dict(), session_id=session_id)
    db.add(db_role)
    db.commit()
    db.refresh(db_role)
    return db_role

def get_role(db: Session, role_id: str):
    return db.query(models.Role).filter(models.Role.id == role_id).first()

def update_role(db: Session, role_id: str, role_update: schemas.RoleCreate):
    db_role = get_role(db, role_id)
    if db_role:
        for key, value in role_update.dict(exclude_unset=True).items():
            setattr(db_role, key, value)
        db.commit()
        db.refresh(db_role)
    return db_role

def update_role_partial(db: Session, role_id: str, update_data: dict):
    db_role = get_role(db, role_id)
    if db_role:
        for key, value in update_data.items():
            setattr(db_role, key, value)
        db.commit()
        db.refresh(db_role)
    return db_role

def delete_role(db: Session, role_id: str):
    db_role = get_role(db, role_id)
    if db_role:
        db.delete(db_role)
        db.commit()
    return db_role

# Global Role (V3)
def create_global_role(db: Session, role: schemas.GlobalRoleCreate):
    db_role = models.GlobalRole(**role.dict())
    db.add(db_role)
    db.commit()
    db.refresh(db_role)
    return db_role

def get_global_roles(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.GlobalRole).offset(skip).limit(limit).all()

def update_global_role(db: Session, role_id: str, role_update: schemas.GlobalRoleCreate):
    db_role = db.query(models.GlobalRole).filter(models.GlobalRole.id == role_id).first()
    if db_role:
        for key, value in role_update.dict(exclude_unset=True).items():
            setattr(db_role, key, value)
        db.commit()
        db.refresh(db_role)
    return db_role

def delete_global_role(db: Session, role_id: str):
    db_role = db.query(models.GlobalRole).filter(models.GlobalRole.id == role_id).first()
    if db_role:
        db.delete(db_role)
        db.commit()
    return db_role

# Message
def get_messages(db: Session, session_id: str, limit: int = 50):
    return db.query(models.Message).filter(models.Message.session_id == session_id).order_by(models.Message.created_at.asc()).all()

def create_message(db: Session, message: schemas.MessageCreate, session_id: str):
    db_message = models.Message(**message.dict(), session_id=session_id)
    db.add(db_message)
    db.commit()
    db.refresh(db_message)
    return db_message

def delete_messages(db: Session, session_id: str):
    db.query(models.Message).filter(models.Message.session_id == session_id).delete()
    db.commit()

def delete_message(db: Session, message_id: str):
    """Delete a single message by ID"""
    message = db.query(models.Message).filter(models.Message.id == message_id).first()
    if message:
        db.delete(message)
        db.commit()
        return True
    return False

def update_message_partial(db: Session, message_id: str, update_data: dict):
    db_message = db.query(models.Message).filter(models.Message.id == message_id).first()
    if db_message:
        for key, value in update_data.items():
            setattr(db_message, key, value)
        db.commit()
        db.refresh(db_message)
    return db_message