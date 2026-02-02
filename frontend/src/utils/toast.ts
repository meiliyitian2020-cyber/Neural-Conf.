/**
 * Toast notification utility
 * Creates and displays temporary notification messages
 */

export type ToastType = 'success' | 'info' | 'error';

export interface ToastOptions {
  message: string;
  type?: ToastType;
  duration?: number; // in milliseconds
}

/**
 * Shows a toast notification
 * @param message - The message to display
 * @param type - The type of toast (success, info, error)
 * @param duration - How long to show the toast in milliseconds (default: 3000)
 */
export const showToast = (message: string, type: ToastType = 'info', duration: number = 3000): void => {
  // Create toast element
  const toast = document.createElement('div');
  toast.textContent = message;
  
  // Set base styles
  const baseStyles = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10000;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 500;
    color: white;
    max-width: 400px;
    word-wrap: break-word;
    opacity: 0;
    transform: translateX(100%);
    transition: all 0.3s ease-out;
  `;
  
  // Type-specific colors
  const typeColors = {
    success: '#34c759',
    info: '#007aff', 
    error: '#ff3b30'
  };
  
  const backgroundColor = typeColors[type];
  toast.style.cssText = baseStyles + `background: ${backgroundColor};`;
  
  // Add CSS animations
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(100%);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
    
    @keyframes slideOut {
      from {
        opacity: 1;
        transform: translateX(0);
      }
      to {
        opacity: 0;
        transform: translateX(100%);
      }
    }
  `;
  
  if (!document.head.querySelector('style[data-toast-styles]')) {
    style.setAttribute('data-toast-styles', 'true');
    document.head.appendChild(style);
  }
  
  // Add to DOM
  document.body.appendChild(toast);
  
  // Trigger slide-in animation
  requestAnimationFrame(() => {
    toast.style.animation = 'slideIn 0.3s ease-out forwards';
  });
  
  // Auto-remove after duration
  setTimeout(() => {
    toast.style.animation = 'slideOut 0.3s ease-in forwards';
    setTimeout(() => {
      if (document.body.contains(toast)) {
        document.body.removeChild(toast);
      }
    }, 300);
  }, duration);
};

/**
 * Convenience methods for different toast types
 */
export const toast = {
  success: (message: string, duration?: number) => showToast(message, 'success', duration),
  info: (message: string, duration?: number) => showToast(message, 'info', duration),
  error: (message: string, duration?: number) => showToast(message, 'error', duration)
};