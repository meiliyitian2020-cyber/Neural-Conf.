import asyncio
import json
from typing import List

class StreamManager:
    def __init__(self):
        self.active_connections: List[asyncio.Queue] = []

    async def connect(self):
        queue = asyncio.Queue()
        self.active_connections.append(queue)
        try:
            while True:
                data = await queue.get()
                yield f"data: {data}\n\n"
        except asyncio.CancelledError:
            self.disconnect(queue)

    def disconnect(self, queue: asyncio.Queue):
        if queue in self.active_connections:
            self.active_connections.remove(queue)

    def broadcast(self, event_type: str, data: dict):
        """
        Broadcasts an event to all connected clients.
        Format: JSON string with 'type' and 'payload'.
        """
        message = json.dumps({
            "type": event_type,
            "payload": data
        }, ensure_ascii=False)
        
        for queue in self.active_connections:
            queue.put_nowait(message)

# Global Instance
stream_manager = StreamManager()
