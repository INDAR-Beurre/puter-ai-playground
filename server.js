import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { init } = require('@heyputer/puter.js/src/init.cjs');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static playground UI
app.use(express.static('.'));

// Cache mapping to store generated images (for /v1/images/cache)
// Limit cache size to 100 items to prevent memory exhaustion leaks
const imageCache = new Map();

function cacheImage(id, data) {
    if (imageCache.size >= 100) {
        // Delete oldest item
        const oldestKey = imageCache.keys().next().value;
        imageCache.delete(oldestKey);
    }
    imageCache.set(id, data);
}

// Map for caching Puter instances by Auth Token (optimizes performance)
const clientCache = new Map();

function getPuterClient(req) {
    let token = null;
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const extracted = authHeader.substring(7).trim();
        // Ignore dummy keys or placeholder tokens and fall back to local .env
        if (extracted && !extracted.startsWith('sk-') && extracted !== 'placeholder') {
            token = extracted;
        }
    }
    
    // Fall back to server environment token if request didn't supply one
    token = token || process.env.PUTER_AUTH_TOKEN;
    
    if (!token) {
        throw new Error("Puter Authentication Token missing. Provide your token in the 'Authorization: Bearer <token>' header or set PUTER_AUTH_TOKEN on the server.");
    }
    
    if (!clientCache.has(token)) {
        clientCache.set(token, init(token));
    }
    return clientCache.get(token);
}

// Convert OpenAI-style message schemas to Puter-compatible schemas (including vision parameters)
function mapOpenAiMessages(messages) {
    if (!Array.isArray(messages)) return [];
    
    return messages.map(msg => {
        if (Array.isArray(msg.content)) {
            const mappedContent = [];
            msg.content.forEach(part => {
                if (part.type === 'text') {
                    mappedContent.push(part.text);
                } else if (part.type === 'image_url') {
                    mappedContent.push({ image_url: { url: part.image_url.url } });
                } else {
                    mappedContent.push(part);
                }
            });
            return { role: msg.role, content: mappedContent };
        }
        return { role: msg.role, content: msg.content };
    });
}

// 1. GET /v1/models
app.get('/v1/models', (req, res) => {
    res.json({
        object: "list",
        data: [
            { id: "qwen/qwen3.7-max", object: "model", created: 1716480000, owned_by: "qwen" },
            { id: "qwen/qwen3.6-max-preview", object: "model", created: 1716480000, owned_by: "qwen" },
            { id: "qwen/qwen3.6-plus", object: "model", created: 1716480000, owned_by: "qwen" },
            { id: "qwen/qwen3.6-flash", object: "model", created: 1716480000, owned_by: "qwen" },
            { id: "qwen/qwen-image-2.0", object: "model", created: 1716480000, owned_by: "qwen" }
        ]
    });
});

// 2. POST /v1/chat/completions
app.post('/v1/chat/completions', async (req, res) => {
    try {
        const puter = getPuterClient(req);
        const {
            model = 'qwen/qwen3.6-plus',
            messages,
            stream = false,
            temperature,
            max_tokens
        } = req.body;

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({
                error: {
                    message: "Parameter 'messages' must be a valid array.",
                    type: "invalid_request_error"
                }
            });
        }

        const mappedMsgs = mapOpenAiMessages(messages);
        const chatOptions = {
            model: model,
            stream: stream
        };

        if (temperature !== undefined) chatOptions.temperature = temperature;
        if (max_tokens !== undefined) chatOptions.max_tokens = max_tokens;

        const chatId = `chatcmpl-${Math.random().toString(36).substring(2, 11)}`;
        const createdTime = Math.floor(Date.now() / 1000);

        if (stream) {
            // Write SSE headers
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');

            // Send initial role stream event
            res.write(`data: ${JSON.stringify({
                id: chatId,
                object: "chat.completion.chunk",
                created: createdTime,
                model: model,
                choices: [{
                    index: 0,
                    delta: { role: "assistant" },
                    finish_reason: null
                }]
            })}\n\n`);

            const responseStream = await puter.ai.chat(mappedMsgs, chatOptions);

            for await (const chunk of responseStream) {
                const text = chunk?.text || "";
                const reasoning = chunk?.reasoning || "";

                const delta = {};
                if (text) delta.content = text;
                if (reasoning) delta.reasoning_content = reasoning;

                if (text || reasoning) {
                    res.write(`data: ${JSON.stringify({
                        id: chatId,
                        object: "chat.completion.chunk",
                        created: createdTime,
                        model: model,
                        choices: [{
                            index: 0,
                            delta: delta,
                            finish_reason: null
                        }]
                    })}\n\n`);
                }
            }

            // Send final completion marker
            res.write(`data: ${JSON.stringify({
                id: chatId,
                object: "chat.completion.chunk",
                created: createdTime,
                model: model,
                choices: [{
                    index: 0,
                    delta: {},
                    finish_reason: "stop"
                }]
            })}\n\n`);

            res.write(`data: [DONE]\n\n`);
            return res.end();
        } else if (model.includes('qwen3.7-max')) {
            // Force stream internally for reasoning models requiring it
            const chatOptions = {
                model: model,
                stream: true
            };
            if (temperature !== undefined) chatOptions.temperature = temperature;
            if (max_tokens !== undefined) chatOptions.max_tokens = max_tokens;

            const responseStream = await puter.ai.chat(mappedMsgs, chatOptions);
            let fullText = "";
            let fullReasoning = "";

            for await (const chunk of responseStream) {
                fullText += chunk?.text || "";
                fullReasoning += chunk?.reasoning || "";
            }

            const responseBody = {
                id: chatId,
                object: "chat.completion",
                created: createdTime,
                model: model,
                choices: [{
                    index: 0,
                    message: {
                        role: "assistant",
                        content: fullText
                    },
                    finish_reason: "stop"
                }],
                usage: {
                    prompt_tokens: 0,
                    completion_tokens: 0,
                    total_tokens: 0
                }
            };

            if (fullReasoning) {
                responseBody.choices[0].message.reasoning_content = fullReasoning;
            }

            return res.json(responseBody);
        } else {
            // Non-streaming JSON completion
            const response = await puter.ai.chat(mappedMsgs, chatOptions);
            const content = response.message?.content || response.toString() || "";
            const reasoning = response.message?.reasoning || response.reasoning || null;

            const responseBody = {
                id: chatId,
                object: "chat.completion",
                created: createdTime,
                model: model,
                choices: [{
                    index: 0,
                    message: {
                        role: "assistant",
                        content: content
                    },
                    finish_reason: "stop"
                }],
                usage: {
                    prompt_tokens: response.usage?.prompt_tokens || 0,
                    completion_tokens: response.usage?.completion_tokens || 0,
                    total_tokens: (response.usage?.prompt_tokens || 0) + (response.usage?.completion_tokens || 0)
                }
            };

            if (reasoning) {
                responseBody.choices[0].message.reasoning_content = reasoning;
            }

            return res.json(responseBody);
        }

    } catch (err) {
        console.error("Chat Completion Error:", err);
        const status = err.message.includes("Token missing") ? 401 : 500;
        return res.status(status).json({
            error: {
                message: err.message || "An error occurred with Puter.js",
                type: "api_error",
                code: err.code || "internal_error"
            }
        });
    }
});

// 3. POST /v1/images/generations
app.post('/v1/images/generations', async (req, res) => {
    try {
        const puter = getPuterClient(req);
        const {
            prompt,
            model = 'qwen/qwen-image-2.0',
            response_format = 'url'
        } = req.body;

        if (!prompt) {
            return res.status(400).json({
                error: {
                    message: "Parameter 'prompt' is required.",
                    type: "invalid_request_error"
                }
            });
        }

        const image = await puter.ai.txt2img(prompt, { model });
        const src = image.src || image.toString();

        if (src.startsWith('http://') || src.startsWith('https://')) {
            if (response_format === 'url') {
                return res.json({
                    created: Math.floor(Date.now() / 1000),
                    data: [{ url: src }]
                });
            } else {
                const imgRes = await fetch(src);
                const arrayBuffer = await imgRes.arrayBuffer();
                const base64Data = Buffer.from(arrayBuffer).toString('base64');
                return res.json({
                    created: Math.floor(Date.now() / 1000),
                    data: [{ b64_json: base64Data }]
                });
            }
        }

        if (!src.startsWith('data:')) {
            throw new Error("Invalid image response format returned from Puter.js (Base64 data URI or HTTP URL expected)");
        }

        const matches = src.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (!matches || matches.length !== 3) {
            throw new Error("Failed to parse base64 image data payload");
        }

        const mimeType = matches[1];
        const base64Data = matches[2];

        if (response_format === 'b64_json') {
            return res.json({
                created: Math.floor(Date.now() / 1000),
                data: [{ b64_json: base64Data }]
            });
        } else {
            // Serve via temporary URL route
            const imageId = Math.random().toString(36).substring(2, 11);
            const binaryBuffer = Buffer.from(base64Data, 'base64');
            
            cacheImage(imageId, {
                buffer: binaryBuffer,
                mimeType: mimeType
            });

            const protocol = req.protocol;
            const host = req.get('host');
            const imageUrl = `${protocol}://${host}/v1/images/cache/${imageId}.png`;

            return res.json({
                created: Math.floor(Date.now() / 1000),
                data: [{ url: imageUrl }]
            });
        }

    } catch (err) {
        console.error("Image Generation Error:", err);
        const status = err.message.includes("Token missing") ? 401 : 500;
        return res.status(status).json({
            error: {
                message: err.message || "Failed to generate image via Puter.js",
                type: "api_error"
            }
        });
    }
});

// 4. GET /v1/images/cache/:id.png
app.get('/v1/images/cache/:id.png', (req, res) => {
    const cached = imageCache.get(req.params.id);
    if (!cached) {
        return res.status(404).send("Image not found or cache expired.");
    }
    res.setHeader('Content-Type', cached.mimeType);
    res.send(cached.buffer);
});

// Handle uncaught exceptions cleanly
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Start Express Server
app.listen(PORT, () => {
    console.log(`Puter AI Playground & OpenAI API listening at http://localhost:${PORT}`);
});
