import os
import sys
import uvicorn
import multiprocessing
import threading
import time
import webview
import logging

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger(__name__)

# Add the current directory to sys.path so we can import backend
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Import the app from backend.main
from backend.main import app

def run_server():
    # Run Uvicorn in a separate thread
    # We use a known port and host
    logger.info("Starting backend server on http://127.0.0.1:8000")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_config=None)

def on_closed():
    # Ensure application exits when window is closed
    logger.info("Window closed, exiting...")
    os._exit(0)

if __name__ == "__main__":
    multiprocessing.freeze_support()
    
    logger.info("=" * 60)
    logger.info("AI开大会 - Neural Conference")
    logger.info("=" * 60)
    
    # 1. Start the Backend Server in a Thread
    t = threading.Thread(target=run_server, daemon=True)
    t.start()
    logger.info("Backend thread started")
    
    # Give it a moment to spin up (optional, but smoother)
    # Ideally we'd poll the port, but a small sleep is usually fine for local host
    # Or strict logic: webview will just load until it's ready
    
    # 2. Create the Native Window
    logger.info("Creating application window...")
    window = webview.create_window(
        title='AI开大会 - Neural Conference', 
        url='http://127.0.0.1:8000',
        width=1280,
        height=800,
        resizable=True,
        text_select=True  # Enable text selection for copying AI responses
    )
    
    # 3. Start the WebView Event Loop
    # This blocks until the window is closed
    # debug=True allows F12 dev tools only in dev mode, good for troubleshooting
    # But usually we turn it off for prod.
    logger.info("Starting webview...")
    webview.start(func=None, debug=False)
    
    # When webview.start returns, the window is closed.
    # Exiting forcingly to kill the daemon thread
    logger.info("Application shutting down...")
    os._exit(0)
