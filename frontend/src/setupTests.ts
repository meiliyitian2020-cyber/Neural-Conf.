import '@testing-library/jest-dom';

// Add custom jest matchers for better testing experience
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeInTheDocument(): R;
      toHaveTextContent(text: string): R;
      toHaveStyle(style: Record<string, any>): R;
    }
  }
}