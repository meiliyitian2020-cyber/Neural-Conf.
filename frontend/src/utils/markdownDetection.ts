/**
 * Detects if content contains markdown formatting patterns
 * @param content - The text content to analyze
 * @returns true if markdown patterns are detected, false otherwise
 */
export const detectMarkdownContent = (content: string): boolean => {
    if (!content || typeof content !== 'string') {
        return false;
    }

    const markdownPatterns = [
        /^#{1,6}\s+/m,           // Headers (# ## ### etc.)
        /\*\*.*?\*\*/,           // Bold text (**text**)
        /\*.*?\*/,               // Italic text (*text*)
        /```[\s\S]*?```/,        // Code blocks (```code```)
        /`.*?`/,                 // Inline code (`code`)
        /^\s*[-*+]\s+/m,         // Unordered lists (- * +)
        /^\s*\d+\.\s+/m,         // Numbered lists (1. 2. etc.)
        /\[.*?\]\(.*?\)/,        // Links ([text](url))
        /\n\s*\n/,               // Multiple line breaks (paragraph separation)
        /^\s*>\s+/m,             // Blockquotes (> text)
        /^\s*\|.*\|/m,           // Tables (| col1 | col2 |)
        /^---+$/m,               // Horizontal rules (---)
        /~~.*?~~/,               // Strikethrough (~~text~~)
    ];
    
    return markdownPatterns.some(pattern => pattern.test(content));
};