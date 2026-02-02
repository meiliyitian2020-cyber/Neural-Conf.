import os
import httpx
from openai import OpenAI, AzureOpenAI
from . import models

class LLMClient:
    def __init__(self, settings: models.Settings):
        self.settings = settings
        self.proxy = settings.proxy_url
        
        # Configure Proxy if set
        # Set a reasonable timeout (30 seconds for connect, 300 for read)
        self.http_client = httpx.Client(proxy=self.proxy, timeout=httpx.Timeout(300.0, connect=30.0)) if self.proxy else httpx.Client(timeout=httpx.Timeout(300.0, connect=30.0))
        
        # Debug logging
        print(f"LLMClient initialized with proxy: {self.proxy}")
        if settings.deepseek_api_key:
            print(f"DeepSeek API Key configured: {settings.deepseek_api_key[:10]}...")
        if settings.deepseek_api_base:
            print(f"DeepSeek API Base: {settings.deepseek_api_base}")
        else:
            print("DeepSeek API Base: Using default (https://api.deepseek.com)")

    def get_client(self, provider: str):
        if provider == 'openai':
            return OpenAI(
                api_key=self.settings.openai_api_key,
                base_url=self.settings.openai_api_base or "https://api.openai.com/v1",
                http_client=self.http_client
            )
        elif provider == 'deepseek':
             return OpenAI(
                api_key=self.settings.deepseek_api_key,
                base_url=self.settings.deepseek_api_base or "https://api.deepseek.com", 
                http_client=self.http_client
            )
        elif provider == 'openrouter':
             return OpenAI(
                api_key=self.settings.openrouter_api_key,
                base_url=self.settings.openrouter_api_base or "https://openrouter.ai/api/v1",
                http_client=self.http_client
            )
        else:
            return OpenAI(
                api_key=self.settings.openai_api_key,
                base_url=self.settings.openai_api_base or "https://api.openai.com/v1",
                http_client=self.http_client
            )

    def list_models(self, provider: str) -> list[str]:
        """Verify API key and return list of models"""
        try:
            print(f"Testing {provider} connection...")
            client = self.get_client(provider)
            
            # Get the actual base URL being used
            base_url = None
            if provider == 'openai':
                base_url = self.settings.openai_api_base or "https://api.openai.com/v1"
            elif provider == 'deepseek':
                base_url = self.settings.deepseek_api_base or "https://api.deepseek.com"
            elif provider == 'openrouter':
                base_url = self.settings.openrouter_api_base or "https://openrouter.ai/api/v1"
            
            print(f"Using base URL: {base_url}")
            print(f"Using proxy: {self.proxy or 'None'}")
            
            # OpenRouter and OpenAI compatible APIs usually support /models
            models_response = client.models.list()
            
            # Extract model IDs
            model_list = [m.id for m in models_response.data]
            print(f"Successfully retrieved {len(model_list)} models from {provider}")
            return sorted(model_list)
        except Exception as e:
            error_msg = str(e)
            print(f"Error listing models for {provider}: {error_msg}")
            
            # Provide more specific error messages
            if "401" in error_msg or "Unauthorized" in error_msg:
                raise Exception(f"API Key无效或已过期 ({provider})")
            elif "403" in error_msg or "Forbidden" in error_msg:
                raise Exception(f"API Key权限不足或余额不足 ({provider})")
            elif "timeout" in error_msg.lower() or "connection" in error_msg.lower():
                raise Exception(f"网络连接超时，请检查网络或代理设置 ({provider})")
            elif "ssl" in error_msg.lower() or "certificate" in error_msg.lower():
                raise Exception(f"SSL证书验证失败，可能是代理或网络问题 ({provider})")
            elif "proxy" in error_msg.lower():
                raise Exception(f"代理连接失败，请检查代理设置 ({provider})")
            elif "dns" in error_msg.lower() or "resolve" in error_msg.lower():
                raise Exception(f"DNS解析失败，请检查网络连接 ({provider})")
            else:
                raise Exception(f"连接失败: {error_msg} ({provider})")

    def generate_response(self, role: models.Role, messages: list[dict], master_prompt: str = ""):
        client = self.get_client(role.model_provider)
        
        # Construct System Prompt
        system_content = f"{master_prompt}\n\n{role.system_prompt}"
        
        # Construct Messages
        api_messages = [{"role": "system", "content": system_content}]
        api_messages.extend(messages)
        
        try:
            response = client.chat.completions.create(
                model=role.model_name,
                messages=api_messages,
                temperature=0.7
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"LLM Error: {e}")
            return f"[Error generating response: {str(e)}]"
    def generate_response_stream(self, role: models.Role, messages: list[dict], master_prompt: str = ""):
        """
        Generator that yields chunks of text from the LLM.
        """
        client = self.get_client(role.model_provider)
        
        # Construct System Prompt
        system_content = f"{master_prompt}\n\n{role.system_prompt}"
        
        # Construct Messages
        api_messages = [{"role": "system", "content": system_content}]
        api_messages.extend(messages)
        
        try:
            response_stream = client.chat.completions.create(
                model=role.model_name,
                messages=api_messages,
                temperature=0.7,
                stream=True  # Enable Streaming
            )
            
            for chunk in response_stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content
                    
        except Exception as e:
            print(f"LLM Stream Error: {e}")
            yield f"[Error: {str(e)}]"
