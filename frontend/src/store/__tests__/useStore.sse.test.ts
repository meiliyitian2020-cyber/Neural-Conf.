/**
 * Tests for SSE (Server-Sent Events) functionality in useStore
 * Focuses on reconnection logic and state synchronization
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

// Mock EventSource
class MockEventSource {
  public onopen: ((event: Event) => void) | null = null;
  public onmessage: ((event: MessageEvent) => void) | null = null;
  public onerror: ((event: Event) => void) | null = null;
  public readyState: number = EventSource.CONNECTING;
  public url: string;

  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;

  constructor(url: string) {
    this.url = url;
    // Simulate successful connection after a short delay
    setTimeout(() => {
      this.readyState = EventSource.OPEN;
      if (this.onopen) {
        this.onopen(new Event('open'));
      }
    }, 10);
  }

  close() {
    this.readyState = EventSource.CLOSED;
  }

  // Helper methods for testing
  simulateMessage(data: any) {
    if (this.onmessage) {
      const event = new MessageEvent('message', {
        data: JSON.stringify(data)
      });
      this.onmessage(event);
    }
  }

  simulateError() {
    this.readyState = EventSource.CLOSED;
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }
}

// Mock the global EventSource
(globalThis as any).EventSource = MockEventSource;

// Mock showToast
jest.mock('../../utils/toast', () => ({
  showToast: jest.fn()
}));

describe('useStore SSE functionality', () => {
  let mockEventSource: MockEventSource | null = null;

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset any existing timers
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    if (mockEventSource) {
      mockEventSource.close();
      mockEventSource = null;
    }
  });

  it('should initialize SSE connection with correct parameters', async () => {
    const { useStore } = await import('../useStore');
    
    const store = useStore.getState();
    
    // Verify initial state
    expect(store.reconnectAttempts).toBe(0);
    expect(store.maxReconnectAttempts).toBe(3);
    expect(store.reconnectInterval).toBe(3000);
    expect(store.eventSource).toBeNull();
  });

  it('should handle stream_end event and refresh session', async () => {
    const { useStore } = await import('../useStore');
    
    // Mock refreshCurrentSession
    const mockRefreshCurrentSession = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
    useStore.setState({
      currentSessionId: 'test-session-id',
      refreshCurrentSession: mockRefreshCurrentSession as any
    });

    const store = useStore.getState();
    store.connectStream();

    // Wait for connection to establish
    await jest.advanceTimersByTimeAsync(20);

    const eventSource = store.eventSource as unknown as MockEventSource;
    expect(eventSource).toBeTruthy();

    // Simulate stream_end event
    eventSource.simulateMessage({
      type: 'stream_end',
      payload: { session_id: 'test-session-id' }
    });

    // Wait for async operations
    await jest.advanceTimersByTimeAsync(10);

    // Verify that refreshCurrentSession was called
    expect(mockRefreshCurrentSession).toHaveBeenCalled();
    
    // Verify streaming state was reset
    const updatedState = useStore.getState();
    expect(updatedState.isGenerating).toBe(false);
    expect(updatedState.streamingContent).toBe('');
    expect(updatedState.streamingRoleName).toBeNull();
  });

  it('should handle status_change event and update session', async () => {
    const { useStore } = await import('../useStore');
    
    // Mock refreshCurrentSession
    const mockRefreshCurrentSession = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
    useStore.setState({
      currentSessionId: 'test-session-id',
      refreshCurrentSession: mockRefreshCurrentSession as any
    });

    const store = useStore.getState();
    store.connectStream();

    // Wait for connection to establish
    await jest.advanceTimersByTimeAsync(20);

    const eventSource = store.eventSource as unknown as MockEventSource;
    
    // Simulate status_change event
    eventSource.simulateMessage({
      type: 'status_change',
      payload: { id: 'test-session-id', status: 'stopped' }
    });

    // Wait for async operations
    await jest.advanceTimersByTimeAsync(10);

    // Verify that refreshCurrentSession was called
    expect(mockRefreshCurrentSession).toHaveBeenCalled();
  });

  it('should implement reconnection logic with max attempts', async () => {
    const { useStore } = await import('../useStore');
    const { showToast } = await import('../../utils/toast');
    
    const store = useStore.getState();
    store.connectStream();

    // Wait for initial connection
    await jest.advanceTimersByTimeAsync(20);

    let eventSource = store.eventSource as unknown as MockEventSource;
    expect(eventSource).toBeTruthy();

    // Simulate first connection failure
    eventSource.simulateError();
    
    // Verify reconnect attempt is scheduled
    let state = useStore.getState();
    expect(state.reconnectAttempts).toBe(1);

    // Advance time to trigger first reconnection
    await jest.advanceTimersByTimeAsync(3000);
    
    // Get the new event source after reconnection
    eventSource = useStore.getState().eventSource as unknown as MockEventSource;
    
    // Simulate second failure
    eventSource.simulateError();
    state = useStore.getState();
    expect(state.reconnectAttempts).toBe(2);

    // Advance time to trigger second reconnection
    await jest.advanceTimersByTimeAsync(3000);
    
    // Simulate third failure
    eventSource = useStore.getState().eventSource as unknown as MockEventSource;
    eventSource.simulateError();
    state = useStore.getState();
    expect(state.reconnectAttempts).toBe(3);

    // Advance time to trigger third reconnection
    await jest.advanceTimersByTimeAsync(3000);
    
    // Simulate fourth failure (should exceed max attempts)
    eventSource = useStore.getState().eventSource as unknown as MockEventSource;
    eventSource.simulateError();

    // Advance time - no more reconnections should happen
    await jest.advanceTimersByTimeAsync(3000);

    // Verify error toast was shown and eventSource was cleared
    expect(showToast).toHaveBeenCalledWith('连接已断开，请刷新页面重试', 'error');
    
    const finalState = useStore.getState();
    expect(finalState.eventSource).toBeNull();
  });

  it('should reset reconnect attempts on successful connection', async () => {
    const { useStore } = await import('../useStore');
    
    const store = useStore.getState();
    
    // Set some reconnect attempts
    useStore.setState({ reconnectAttempts: 2 });
    
    store.connectStream();

    // Wait for connection to establish
    await jest.advanceTimersByTimeAsync(20);

    // Verify reconnect attempts were reset
    const state = useStore.getState();
    expect(state.reconnectAttempts).toBe(0);
  });
});