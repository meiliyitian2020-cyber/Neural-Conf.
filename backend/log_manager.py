"""
Log manager for collecting and distributing logs via API.
"""

import logging
from collections import deque
from datetime import datetime
from typing import List, Dict
import threading


class LogManager:
    """Manages logs and provides them via API."""
    
    def __init__(self, max_logs: int = 1000):
        self.max_logs = max_logs
        self.logs = deque(maxlen=max_logs)
        self.lock = threading.Lock()
    
    def add_log(self, level: str, source: str, message: str):
        """Add a log entry."""
        with self.lock:
            log_entry = {
                "timestamp": datetime.now().isoformat(),
                "level": level,
                "source": source,
                "message": message
            }
            self.logs.append(log_entry)
    
    def get_logs(self, limit: int = None) -> List[Dict]:
        """Get recent logs."""
        with self.lock:
            if limit:
                return list(self.logs)[-limit:]
            return list(self.logs)
    
    def clear_logs(self):
        """Clear all logs."""
        with self.lock:
            self.logs.clear()


# Global log manager instance
log_manager = LogManager()


class APILogHandler(logging.Handler):
    """Custom log handler that sends logs to the log manager."""
    
    def __init__(self, source: str = "backend"):
        super().__init__()
        self.source = source
    
    def emit(self, record):
        """Emit a log record."""
        try:
            log_manager.add_log(
                level=record.levelname,
                source=self.source,
                message=self.format(record)
            )
        except Exception:
            self.handleError(record)
