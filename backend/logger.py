"""
Logging configuration for AI开大会 backend.
"""

import logging
import os
from logging.handlers import RotatingFileHandler
from datetime import datetime
from .log_manager import APILogHandler

def setup_logger():
    """Setup logging to both console and API."""
    
    # Create logs directory if it doesn't exist
    log_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'logs')
    os.makedirs(log_dir, exist_ok=True)
    
    # Log file path
    log_file = os.path.join(log_dir, 'backend.log')
    
    # Create logger
    logger = logging.getLogger('backend')
    logger.setLevel(logging.DEBUG)
    
    # Remove existing handlers
    logger.handlers.clear()
    
    # Console handler
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_format = logging.Formatter(
        '%(asctime)s - %(levelname)s - %(name)s - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )
    console_handler.setFormatter(console_format)
    
    # File handler with rotation
    file_handler = RotatingFileHandler(
        log_file,
        maxBytes=10*1024*1024,  # 10MB
        backupCount=5,
        encoding='utf-8'
    )
    file_handler.setLevel(logging.DEBUG)
    file_format = logging.Formatter(
        '%(asctime)s,%(msecs)03d - %(levelname)s - %(name)s - %(message)s',
        datefmt='%Y-%m-%d %H:%M:%S'
    )
    file_handler.setFormatter(file_format)
    
    # API handler for log viewer
    api_handler = APILogHandler(source="backend")
    api_handler.setLevel(logging.DEBUG)
    api_format = logging.Formatter('%(message)s')
    api_handler.setFormatter(api_format)
    
    # Add handlers
    logger.addHandler(console_handler)
    logger.addHandler(file_handler)
    logger.addHandler(api_handler)
    
    return logger

# Create global logger instance
logger = setup_logger()
