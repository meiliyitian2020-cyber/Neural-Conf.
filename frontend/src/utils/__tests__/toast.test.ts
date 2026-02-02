import { showToast, toast } from '../toast';

// Mock DOM methods
Object.defineProperty(document, 'createElement', {
  value: jest.fn(() => ({
    style: { cssText: '' },
    setAttribute: jest.fn(),
    textContent: ''
  }))
});

Object.defineProperty(document, 'head', {
  value: {
    appendChild: jest.fn(),
    querySelector: jest.fn(() => null)
  }
});

Object.defineProperty(document.body, 'appendChild', {
  value: jest.fn(),
  writable: true
});

Object.defineProperty(document.body, 'removeChild', {
  value: jest.fn(),
  writable: true
});

Object.defineProperty(document.body, 'contains', {
  value: jest.fn(() => true),
  writable: true
});

// Mock requestAnimationFrame
(globalThis as any).requestAnimationFrame = jest.fn(cb => setTimeout(cb, 0));

describe('Toast Utility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should create and display a toast message', () => {
    showToast('Test message', 'success');
    
    expect(document.createElement).toHaveBeenCalledWith('div');
    expect(document.body.appendChild).toHaveBeenCalled();
  });

  it('should use correct colors for different toast types', () => {
    const mockElement = {
      style: { cssText: '' },
      setAttribute: jest.fn(),
      textContent: ''
    };
    
    (document.createElement as jest.Mock).mockReturnValue(mockElement);
    
    showToast('Success message', 'success');
    expect(mockElement.style.cssText).toContain('#34c759');
    
    showToast('Error message', 'error');
    expect(mockElement.style.cssText).toContain('#ff3b30');
    
    showToast('Info message', 'info');
    expect(mockElement.style.cssText).toContain('#007aff');
  });

  it('should provide convenience methods', async () => {
    const toastModule = await import('../toast');
    const showToastSpy = jest.spyOn(toastModule, 'showToast');
    
    toast.success('Success');
    expect(showToastSpy).toHaveBeenCalledWith('Success', 'success', undefined);
    
    toast.error('Error');
    expect(showToastSpy).toHaveBeenCalledWith('Error', 'error', undefined);
    
    toast.info('Info');
    expect(showToastSpy).toHaveBeenCalledWith('Info', 'info', undefined);
  });

  it('should auto-remove toast after specified duration', () => {
    showToast('Test message', 'info', 1000);
    
    // Fast-forward time
    jest.advanceTimersByTime(1000);
    
    // Should trigger slideOut animation
    expect(setTimeout).toHaveBeenCalled();
  });
});