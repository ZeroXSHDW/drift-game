// freellmapi Client - Client for freellmapi LLM API
import fetch from 'node-fetch';

export class FreellmapiClient {
    constructor(options = {}) {
        this.apiKey = options.apiKey || process.env.FREELLMAPI_API_KEY || '';
        this.endpoint = options.endpoint || process.env.FREELLMAPI_ENDPOINT || 'https://api.freellmapi.com/v1';
        this.model = options.model || 'kilo-auto/free';
        this.timeout = options.timeout || 30000;
    }

    async chat(messages, options = {}) {
        const payload = {
            model: options.model || this.model,
            messages,
            temperature: options.temperature || 0.7,
            max_tokens: options.max_tokens || 4000,
            stream: false
        };

        try {
            const response = await fetch(`${this.endpoint}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(this.timeout)
            });

            if (!response.ok) {
                throw new Error(`freellmapi error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            return data.choices?.[0]?.message?.content || '';
        } catch (err) {
            console.error('freellmapi client error:', err.message);
            throw err;
        }
    }

    async improveCode(code, context, filePath) {
        const messages = [
            {
                role: 'system',
                content: `You are Kilo, an expert software engineer specializing in Three.js, WebGL, and game development. Your task is to improve the drift game's visuals, performance, and features. Analyze the provided code and context, then suggest specific, implementable improvements. Return ONLY the improved code, no explanations, no markdown code blocks, just the raw code.`
            },
            {
                role: 'user',
                content: `File: ${filePath}\nContext: ${context}\n\nCurrent code:\n\`\`\`javascript\n${code}\n\`\`\`\n\nImprove this code with:\n1. Better visuals (lighting, materials, post-processing)\n2. Performance optimizations\n3. New features (particles, effects, transitions)\n4. ECC-style cinematic enhancements\n5. Bug fixes and stability improvements\n\nReturn the complete improved code.`
            }
        ];

        return await this.chat(messages, { temperature: 0.8, max_tokens: 8000 });
    }

    async generateShader(type, description) {
        const messages = [
            {
                role: 'system',
                content: 'You are a GLSL shader expert. Generate high-quality Three.js shader code for visual effects.'
            },
            {
                role: 'user',
                content: `Create a ${type} shader for a drift racing game. Description: ${description}. Return only the shader code in JavaScript module format with uniforms, vertexShader, and fragmentShader.`
            }
        ];

        return await this.chat(messages, { temperature: 0.7, max_tokens: 4000 });
    }
}
