export interface Settings {
    id: number;
    openai_api_key?: string;
    openai_api_base?: string;
    deepseek_api_key?: string;
    deepseek_api_base?: string;
    openrouter_api_key?: string;
    openrouter_api_base?: string;
    proxy_url?: string;
    theme: 'light' | 'dark';
    available_models?: { [provider: string]: string[] };
}

export interface GlobalRole {
    id: string; // Changed to string (UUID)
    name: string;
    avatar?: string;
    system_prompt: string;
    model_provider: string;
    model_name: string;
}

export interface Role {
    id: string;
    session_id: string;
    name: string;
    avatar?: string;
    system_prompt: string;
    model_provider: string;
    model_name: string;
    use_proxy?: boolean;
    order_index: number;
    
    // New fields for advanced role interaction
    is_summarizer?: boolean;
    speak_weight?: number;
    is_private_respondent?: boolean;
}

export interface Message {
    id: string;
    session_id: string;
    role_id?: string;
    content: string;
    type: 'user' | 'ai' | 'system_injection';
    is_anchor: boolean;
    created_at: string;
}

export interface Session {
    id: string;
    name: string;
    master_prompt?: string;
    max_loops: number;
    status: 'active' | 'stopped';
    is_demo?: boolean;
    created_at: string;
    roles: Role[];
    messages: Message[];
}

export interface CreateSessionDTO {
    name: string;
}

export interface CreateRoleDTO {
    name: string;
    avatar?: string;
    system_prompt: string;
    model_provider: string;
    model_name: string;
    use_proxy?: boolean;
    order_index: number;
    
    // New fields for advanced role interaction
    is_summarizer?: boolean;
    speak_weight?: number;
    is_private_respondent?: boolean;
}

export interface CreateMessageDTO {
    content: string;
    type: 'user' | 'ai' | 'system_injection';
    is_anchor?: boolean;
    role_id?: string;
}
