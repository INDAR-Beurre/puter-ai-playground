// Puter.js AI Playground Application Logic

// Supported Models Array
const MODELS = [
    {
        id: "qwen/qwen3.6-plus",
        name: "Qwen 3.6 Plus",
        badge: "General + Vision",
        desc: "Default conversational assistant. Supports text and image URL analysis.",
        type: "chat",
        multimodal: true
    },
    {
        id: "qwen/qwen3.6-flash",
        name: "qwen/qwen3.6-flash",
        badge: "Fast & Light",
        desc: "High speed, low latency model. Great for simple tasks and quick replies.",
        type: "chat",
        multimodal: false
    },
    {
        id: "qwen/qwen3.6-max-preview",
        name: "Qwen 3.6 Max Preview",
        badge: "Coding Expert",
        desc: "Advanced logic and coding assistant. Highly optimized for software tasks.",
        type: "chat",
        multimodal: false
    },
    {
        id: "qwen/qwen3.7-max",
        name: "Qwen 3.7 Max",
        badge: "Deep Reasoning",
        desc: "Uses step-by-step reasoning. Ideal for complex mathematical and logic problems.",
        type: "chat",
        multimodal: false,
        reasoning: true
    }
];

// Determine Backend Host Address
const API_BASE = window.location.origin.startsWith('file:') 
    ? 'http://localhost:3080' 
    : window.location.origin;

// App State
let state = {
    activeTab: 'chat-panel', // 'chat-panel' or 'image-gen-panel'
    selectedModel: MODELS[0].id,
    systemPrompt: "You are a helpful AI assistant powered by Puter.js.",
    puterToken: "",
    chatHistory: [],
    currentAttachmentUrl: null,
    generatedImages: []
};

// DOM Elements
const elements = {
    mobileToggle: document.getElementById('mobile-toggle'),
    sidebar: document.getElementById('sidebar'),
    navTabs: document.querySelectorAll('.nav-tab'),
    panels: document.querySelectorAll('.panel'),
    modelListContainer: document.getElementById('model-list-container'),
    systemPromptInput: document.getElementById('system-prompt'),
    puterTokenInput: document.getElementById('puter-token'),
    btnLoginPuter: document.getElementById('btn-login-puter'),
    btnClearChat: document.getElementById('btn-clear-chat'),
    btnExportChat: document.getElementById('btn-export-chat'),
    btnHowItWorks: document.getElementById('btn-how-it-works'),
    
    // Chat sandbox elements
    chatMessagesContainer: document.getElementById('chat-messages-container'),
    attachmentBar: document.getElementById('attachment-bar'),
    attachmentImg: document.getElementById('attachment-img'),
    btnClearAttachment: document.getElementById('btn-clear-attachment'),
    btnAttachImage: document.getElementById('btn-attach-image'),
    chatInputTextarea: document.getElementById('chat-input-textarea'),
    btnSendMessage: document.getElementById('btn-send-message'),
    
    // Image Gen elements
    imagePrompt: document.getElementById('image-prompt'),
    presetBtns: document.querySelectorAll('.preset-btn'),
    btnGenerateImage: document.getElementById('btn-generate-image'),
    imgPlaceholder: document.getElementById('img-placeholder'),
    imgLoader: document.getElementById('img-loader'),
    imgResultWrapper: document.getElementById('img-result-wrapper'),
    imgResult: document.getElementById('img-result'),
    btnDownloadImg: document.getElementById('btn-download-img'),
    btnFullscreenImg: document.getElementById('btn-fullscreen-img'),
    galleryGridContainer: document.getElementById('gallery-grid-container'),
    
    // Dialogs
    dialogAttach: document.getElementById('dialog-attach-image'),
    dialogHow: document.getElementById('dialog-how-it-works'),
    btnSubmitImageUrl: document.getElementById('btn-submit-image-url'),
    inputImageUrl: document.getElementById('input-image-url'),
    btnCloseAttachDialog: document.getElementById('btn-close-attach-dialog'),
    btnCloseHowDialog: document.getElementById('btn-close-how-dialog'),
    btnCloseHowConfirm: document.getElementById('btn-close-how-confirm')
};

// Initialize Application
function init() {
    loadSavedState();
    renderModelSelector();
    setupEventListeners();
    renderChatHistory();
    renderGallery();
    
    handleResize();
    window.addEventListener('resize', handleResize);
    
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Save & Load state to localStorage
function saveState() {
    localStorage.setItem('puter_sandbox_state', JSON.stringify({
        selectedModel: state.selectedModel,
        systemPrompt: state.systemPrompt,
        puterToken: state.puterToken,
        chatHistory: state.chatHistory,
        generatedImages: state.generatedImages
    }));
}

function loadSavedState() {
    const saved = localStorage.getItem('puter_sandbox_state');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.selectedModel) state.selectedModel = parsed.selectedModel;
            if (parsed.systemPrompt) {
                state.systemPrompt = parsed.systemPrompt;
                elements.systemPromptInput.value = parsed.systemPrompt;
            }
            if (parsed.puterToken) {
                state.puterToken = parsed.puterToken;
                elements.puterTokenInput.value = parsed.puterToken;
            } else {
                const nativeToken = localStorage.getItem('puter.auth.token');
                if (nativeToken) {
                    state.puterToken = nativeToken;
                    elements.puterTokenInput.value = nativeToken;
                }
            }
            if (parsed.chatHistory) state.chatHistory = parsed.chatHistory;
            if (parsed.generatedImages) state.generatedImages = parsed.generatedImages;
        } catch (e) {
            console.error("Failed to parse saved state", e);
        }
    }
}

// Render Model list in Sidebar
function renderModelSelector() {
    elements.modelListContainer.innerHTML = '';
    
    MODELS.forEach(model => {
        const option = document.createElement('button');
        option.className = `model-option ${state.selectedModel === model.id ? 'active' : ''}`;
        option.setAttribute('data-id', model.id);
        
        option.innerHTML = `
            <div class="model-header">
                <span class="model-name">${model.name}</span>
                <span class="model-badge">${model.badge}</span>
            </div>
            <div class="model-desc">${model.desc}</div>
        `;
        
        option.addEventListener('click', () => {
            document.querySelectorAll('.model-option').forEach(el => el.classList.remove('active'));
            option.classList.add('active');
            state.selectedModel = model.id;
            saveState();
            toggleAttachmentSupport(model.multimodal);
        });
        
        elements.modelListContainer.appendChild(option);
    });
    
    const activeModel = MODELS.find(m => m.id === state.selectedModel) || MODELS[0];
    toggleAttachmentSupport(activeModel.multimodal);
}

function toggleAttachmentSupport(isMultimodal) {
    if (isMultimodal) {
        elements.btnAttachImage.style.display = 'flex';
    } else {
        elements.btnAttachImage.style.display = 'none';
        clearAttachment();
    }
}

// Setup Event Listeners
function setupEventListeners() {
    elements.navTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            elements.navTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const target = tab.getAttribute('data-target');
            state.activeTab = target;
            
            elements.panels.forEach(panel => {
                if (panel.id === target) {
                    panel.classList.add('active');
                } else {
                    panel.classList.remove('active');
                }
            });
            
            const chatSettings = document.getElementById('chat-settings-section');
            if (target === 'chat-panel') {
                chatSettings.style.display = 'block';
            } else {
                chatSettings.style.display = 'none';
            }
        });
    });
    
    elements.mobileToggle.addEventListener('click', () => {
        elements.sidebar.classList.toggle('open');
    });
    
    elements.systemPromptInput.addEventListener('input', (e) => {
        state.systemPrompt = e.target.value;
        saveState();
    });
    
    elements.puterTokenInput.addEventListener('input', (e) => {
        state.puterToken = e.target.value.trim();
        saveState();
    });
    
    elements.btnLoginPuter.addEventListener('click', async () => {
        try {
            if (!window.puter) {
                throw new Error("Puter.js script is not loaded yet. Check your connection.");
            }
            await window.puter.auth.signIn();
            const token = localStorage.getItem('puter.auth.token');
            if (token) {
                state.puterToken = token;
                elements.puterTokenInput.value = token;
                saveState();
                alert("Authenticated successfully! Your token has been filled in.");
            } else {
                alert("Successfully signed in, but your token was not found in browser storage.");
            }
        } catch (err) {
            console.error("Authentication error:", err);
            alert("Authentication failed: " + (err.message || err));
        }
    });
    
    elements.btnClearChat.addEventListener('click', () => {
        if (confirm("Are you sure you want to clear the conversation history?")) {
            state.chatHistory = [];
            saveState();
            renderChatHistory();
        }
    });
    
    elements.btnExportChat.addEventListener('click', () => {
        if (state.chatHistory.length === 0) {
            alert("No conversation history to export.");
            return;
        }
        
        let transcript = `Puter.js AI Playground Chat Transcript\n`;
        transcript += `Exported: ${new Date().toLocaleString()}\n`;
        transcript += `System Prompt: ${state.systemPrompt}\n`;
        transcript += `--------------------------------------\n\n`;
        
        state.chatHistory.forEach(msg => {
            const role = msg.role === 'user' ? 'USER' : 'AI';
            transcript += `[${role}] (${msg.model || 'Unknown'})\n`;
            if (msg.imageUrl) transcript += `Attached Image: ${msg.imageUrl}\n`;
            if (msg.reasoning) transcript += `Reasoning Process:\n${msg.reasoning}\n\n`;
            transcript += `${msg.text}\n`;
            transcript += `\n======================================\n\n`;
        });
        
        const blob = new Blob([transcript], { type: 'text/plain' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `puter-chat-transcript-${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });
    
    elements.btnHowItWorks.addEventListener('click', () => {
        elements.dialogHow.showModal();
    });
    
    elements.btnCloseHowDialog.addEventListener('click', () => elements.dialogHow.close());
    elements.btnCloseHowConfirm.addEventListener('click', () => elements.dialogHow.close());
    
    elements.btnAttachImage.addEventListener('click', () => {
        elements.dialogAttach.showModal();
    });
    
    elements.btnCloseAttachDialog.addEventListener('click', () => elements.dialogAttach.close());
    
    elements.btnSubmitImageUrl.addEventListener('click', () => {
        const url = elements.inputImageUrl.value.trim();
        if (url) {
            state.currentAttachmentUrl = url;
            elements.attachmentImg.src = url;
            elements.attachmentBar.style.display = 'flex';
            elements.dialogAttach.close();
            adjustChatTextareaHeight();
        }
    });
    
    elements.btnClearAttachment.addEventListener('click', () => {
        clearAttachment();
    });
    
    elements.chatInputTextarea.addEventListener('input', () => {
        adjustChatTextareaHeight();
        toggleSendButtonState();
    });
    
    elements.chatInputTextarea.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    elements.btnSendMessage.addEventListener('click', () => {
        sendMessage();
    });
    
    document.querySelectorAll('.welcome-tip').forEach(tip => {
        tip.addEventListener('click', () => {
            const prompt = tip.getAttribute('data-prompt');
            elements.chatInputTextarea.value = prompt;
            adjustChatTextareaHeight();
            toggleSendButtonState();
            elements.chatInputTextarea.focus();
        });
    });
    
    elements.imagePrompt.addEventListener('input', () => {
        elements.btnGenerateImage.disabled = !elements.imagePrompt.value.trim();
    });
    
    elements.presetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.presetBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const suffix = btn.getAttribute('data-suffix');
            let baseVal = elements.imagePrompt.value;
            
            elements.presetBtns.forEach(b => {
                const s = b.getAttribute('data-suffix');
                if (baseVal.endsWith(s)) {
                    baseVal = baseVal.substring(0, baseVal.length - s.length);
                }
            });
            
            elements.imagePrompt.value = baseVal.trim() + suffix;
            elements.btnGenerateImage.disabled = false;
        });
    });
    
    elements.btnGenerateImage.addEventListener('click', generateImage);
    
    elements.btnDownloadImg.addEventListener('click', () => {
        if (elements.imgResult.src) {
            downloadResource(elements.imgResult.src, `qwen-image-${Date.now()}.png`);
        }
    });
    
    elements.btnFullscreenImg.addEventListener('click', () => {
        if (elements.imgResult.src) {
            const win = window.open();
            win.document.write(`<img src="${elements.imgResult.src}" style="max-width:100%; max-height:100vh; display:block; margin:auto;" />`);
        }
    });
}

function adjustChatTextareaHeight() {
    const txt = elements.chatInputTextarea;
    txt.style.height = 'auto';
    txt.style.height = (txt.scrollHeight - 6) + 'px';
}

function toggleSendButtonState() {
    const hasText = elements.chatInputTextarea.value.trim().length > 0;
    elements.btnSendMessage.disabled = !hasText;
}

function clearAttachment() {
    state.currentAttachmentUrl = null;
    elements.attachmentBar.style.display = 'none';
    elements.attachmentImg.src = '';
    adjustChatTextareaHeight();
}

function handleResize() {
    if (window.innerWidth <= 900) {
        elements.mobileToggle.style.display = 'flex';
    } else {
        elements.mobileToggle.style.display = 'none';
        elements.sidebar.classList.remove('open');
    }
}

// Simple Markdown to HTML parser
function parseMarkdown(text) {
    if (!text) return "";
    let html = text;
    
    html = html.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    
    const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
    html = html.replace(codeBlockRegex, (match, lang, code) => {
        return `<pre><code class="language-${lang}">${code.trim()}</code></pre>`;
    });
    
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    
    html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
    
    let lines = html.split('\n');
    let inList = false;
    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (line.startsWith('- ') || line.startsWith('* ')) {
            if (!inList) {
                lines[i] = '<ul><li>' + line.substring(2) + '</li>';
                inList = true;
            } else {
                lines[i] = '<li>' + line.substring(2) + '</li>';
            }
        } else {
            if (inList) {
                lines[i-1] = lines[i-1] + '</ul>';
                inList = false;
            }
        }
    }
    if (inList) {
        lines[lines.length - 1] = lines[lines.length - 1] + '</ul>';
    }
    html = lines.join('\n');
    
    html = html.replace(/\n/g, '<br>');
    html = html.replace(/<\/li><br>/g, '</li>');
    html = html.replace(/<ul><br>/g, '<ul>');
    html = html.replace(/<\/ul><br>/g, '</ul>');
    html = html.replace(/<pre><br>/g, '<pre>');
    html = html.replace(/<\/pre><br>/g, '</pre>');
    
    return html;
}

// Render historical chat messages
function renderChatHistory() {
    if (state.chatHistory.length === 0) {
        elements.chatMessagesContainer.innerHTML = `
            <div class="welcome-box">
                <div class="welcome-icon">
                    <i data-lucide="sparkles"></i>
                </div>
                <h2>Welcome to Puter Sandbox</h2>
                <p>Interact with advanced Qwen LLMs directly in your browser. Choose a model from the sidebar and start chatting!</p>
                <div class="welcome-tips">
                    <div class="welcome-tip" data-prompt="Explain quantum computing in a simple, easy to understand way.">
                        <strong>💡 Quantum Computing</strong><br>Explain in simple terms
                    </div>
                    <div class="welcome-tip" data-prompt="Write a JavaScript function to search a sorted list using binary search.">
                        <strong>💻 Coding Assistant</strong><br>Write binary search in JS
                    </div>
                    <div class="welcome-tip" data-prompt="Explain relativity and quantum mechanics in one combined theory.">
                        <strong>🧠 Complex Reasoning</strong><br>Relativity & Quantum Theory
                    </div>
                    <div class="welcome-tip" data-prompt="What do you see in this image? (Please attach an image first)">
                        <strong>👁️ Image Analysis</strong><br>Analyze a vision URL
                    </div>
                </div>
            </div>
        `;
        document.querySelectorAll('.welcome-tip').forEach(tip => {
            tip.addEventListener('click', () => {
                const prompt = tip.getAttribute('data-prompt');
                elements.chatInputTextarea.value = prompt;
                adjustChatTextareaHeight();
                toggleSendButtonState();
                elements.chatInputTextarea.focus();
            });
        });
        
        if (window.lucide) window.lucide.createIcons();
        return;
    }
    
    elements.chatMessagesContainer.innerHTML = '';
    state.chatHistory.forEach(msg => {
        appendMessageToDom(msg);
    });
    
    elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
}

// Append message block to DOM
function appendMessageToDom(msg) {
    const isUser = msg.role === 'user';
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${isUser ? 'user' : 'bot'}`;
    
    let imageHtml = '';
    if (msg.imageUrl) {
        imageHtml = `<img src="${msg.imageUrl}" class="chat-img-preview" alt="Attached Vision Image">`;
    }
    
    let reasoningHtml = '';
    if (msg.reasoning) {
        reasoningHtml = `
            <div class="reasoning-container">
                <details open>
                    <summary class="reasoning-header">
                        <i data-lucide="brain" style="width:12px;height:12px;"></i> Thinking Process
                    </summary>
                    <div class="reasoning-content">${msg.reasoning}</div>
                </details>
            </div>
        `;
    }
    
    const parsedText = parseMarkdown(msg.text);
    
    msgDiv.innerHTML = `
        <div class="msg-avatar">
            ${isUser ? 'U' : 'AI'}
        </div>
        <div class="msg-content-wrapper">
            ${imageHtml}
            <div class="msg-bubble">${parsedText}</div>
            ${reasoningHtml}
            <span class="msg-time">${msg.time}</span>
        </div>
    `;
    
    elements.chatMessagesContainer.appendChild(msgDiv);
    if (window.lucide) window.lucide.createIcons();
}

// Send Message (POSTs to our local server /v1/chat/completions to avoid popups)
async function sendMessage() {
    const textPrompt = elements.chatInputTextarea.value.trim();
    if (!textPrompt) return;
    
    elements.chatInputTextarea.value = '';
    adjustChatTextareaHeight();
    elements.btnSendMessage.disabled = true;
    elements.sidebar.classList.remove('open');
    
    const welcome = elements.chatMessagesContainer.querySelector('.welcome-box');
    if (welcome) welcome.remove();
    
    // Log user message locally
    const userMsg = {
        role: 'user',
        text: textPrompt,
        imageUrl: state.currentAttachmentUrl,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        model: state.selectedModel
    };
    
    state.chatHistory.push(userMsg);
    appendMessageToDom(userMsg);
    elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
    
    const imageToAnalyze = state.currentAttachmentUrl;
    clearAttachment();
    
    // Setup Bot message bubble
    const botMsgDiv = document.createElement('div');
    botMsgDiv.className = 'message bot';
    botMsgDiv.innerHTML = `
        <div class="msg-avatar">AI</div>
        <div class="msg-content-wrapper">
            <div class="msg-bubble" id="streaming-bubble">...</div>
            <span class="msg-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
    `;
    
    const loaderDiv = document.createElement('div');
    loaderDiv.className = 'typing-indicator';
    loaderDiv.id = 'chat-typing-loader';
    loaderDiv.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;
    elements.chatMessagesContainer.appendChild(loaderDiv);
    elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
    
    let assistantText = '';
    let assistantReasoning = '';
    
    try {
        // Map messages history to OpenAI-compatible format
        const apiMessages = [];
        if (state.systemPrompt) {
            apiMessages.push({ role: 'system', content: state.systemPrompt });
        }
        
        // Include previous messages
        state.chatHistory.slice(0, -1).forEach(msg => {
            if (msg.imageUrl) {
                apiMessages.push({
                    role: msg.role,
                    content: [
                        { type: 'text', text: msg.text },
                        { type: 'image_url', image_url: { url: msg.imageUrl } }
                    ]
                });
            } else {
                apiMessages.push({ role: msg.role, content: msg.text });
            }
        });
        
        // Include active user message
        if (imageToAnalyze) {
            apiMessages.push({
                role: 'user',
                content: [
                    { type: 'text', text: textPrompt },
                    { type: 'image_url', image_url: { url: imageToAnalyze } }
                ]
            });
        } else {
            apiMessages.push({ role: 'user', content: textPrompt });
        }
        
        const headers = {
            'Content-Type': 'application/json'
        };
        if (state.puterToken) {
            headers['Authorization'] = `Bearer ${state.puterToken}`;
        }
        
        // Call local server
        const response = await fetch(`${API_BASE}/v1/chat/completions`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                model: state.selectedModel,
                messages: apiMessages,
                stream: true
            })
        });
        
        loaderDiv.remove();
        
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error?.message || `Server returned ${response.status}`);
        }
        
        elements.chatMessagesContainer.appendChild(botMsgDiv);
        const streamingBubble = document.getElementById('streaming-bubble');
        let reasoningDiv = null;
        let reasoningContent = null;
        
        // Parse SSE stream
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop();
            
            for (const line of lines) {
                const cleaned = line.trim();
                if (!cleaned || !cleaned.startsWith('data: ')) continue;
                const dataStr = cleaned.slice(6);
                if (dataStr === '[DONE]') continue;
                
                try {
                    const parsed = JSON.parse(dataStr);
                    const delta = parsed.choices?.[0]?.delta;
                    if (delta) {
                        if (delta.reasoning_content) {
                            assistantReasoning += delta.reasoning_content;
                            if (!reasoningDiv) {
                                reasoningDiv = document.createElement('div');
                                reasoningDiv.className = 'reasoning-container';
                                reasoningDiv.innerHTML = `
                                    <details open>
                                        <summary class="reasoning-header">
                                            <i data-lucide="brain" style="width:12px;height:12px;"></i> Thinking Process
                                        </summary>
                                        <div class="reasoning-content" id="streaming-reasoning"></div>
                                    </details>
                                `;
                                botMsgDiv.querySelector('.msg-content-wrapper').appendChild(reasoningDiv);
                                reasoningContent = document.getElementById('streaming-reasoning');
                                if (window.lucide) window.lucide.createIcons();
                            }
                            reasoningContent.textContent = assistantReasoning;
                        }
                        if (delta.content) {
                            assistantText += delta.content;
                            streamingBubble.innerHTML = parseMarkdown(assistantText);
                        }
                    }
                } catch (e) {
                    console.error("Failed to parse chunk", e);
                }
            }
            elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
        }
        
        streamingBubble.id = '';
        
        const botMsg = {
            role: 'bot',
            text: assistantText || "(No response returned)",
            reasoning: assistantReasoning || null,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            model: state.selectedModel
        };
        state.chatHistory.push(botMsg);
        saveState();
        
    } catch (err) {
        console.error("AI Fetch Failure", err);
        loaderDiv.remove();
        
        const errorDiv = document.createElement('div');
        errorDiv.className = 'message bot';
        errorDiv.innerHTML = `
            <div class="msg-avatar" style="background:#fecaca; color:#ef4444; border-color:#fca5a5;">!</div>
            <div class="msg-content-wrapper">
                <div class="msg-bubble" style="color:#ef4444; border-color:#fca5a5; background:rgba(239,68,68,0.05);">
                    <strong>Error connecting to server API:</strong> ${err.message || 'Make sure your backend server is running.'}
                </div>
                <span class="msg-time">${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
        `;
        elements.chatMessagesContainer.appendChild(errorDiv);
    } finally {
        toggleSendButtonState();
        elements.chatMessagesContainer.scrollTop = elements.chatMessagesContainer.scrollHeight;
    }
}

// Generate Image (POSTs to our local server /v1/images/generations to avoid popups)
async function generateImage() {
    const prompt = elements.imagePrompt.value.trim();
    if (!prompt) return;
    
    elements.btnGenerateImage.disabled = true;
    elements.imgPlaceholder.style.display = 'none';
    elements.imgResultWrapper.style.display = 'none';
    elements.imgLoader.style.display = 'flex';
    
    try {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (state.puterToken) {
            headers['Authorization'] = `Bearer ${state.puterToken}`;
        }
        
        const response = await fetch(`${API_BASE}/v1/images/generations`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify({
                prompt: prompt,
                model: "qwen/qwen-image-2.0",
                response_format: "url"
            })
        });
        
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error?.message || `Server returned ${response.status}`);
        }
        
        const resData = await response.json();
        const src = resData.data?.[0]?.url;
        
        if (!src) {
            throw new Error("No image output returned from API server.");
        }
        
        elements.imgResult.src = src;
        elements.imgLoader.style.display = 'none';
        elements.imgResultWrapper.style.display = 'flex';
        
        state.generatedImages.unshift({
            prompt: prompt,
            src: src,
            time: new Date().toLocaleString()
        });
        if (state.generatedImages.length > 8) {
            state.generatedImages.pop();
        }
        
        saveState();
        renderGallery();
        
    } catch (err) {
        console.error("Image generation failure", err);
        elements.imgLoader.style.display = 'none';
        elements.imgPlaceholder.style.display = 'flex';
        elements.imgPlaceholder.querySelector('h3').textContent = "Generation Failed";
        elements.imgPlaceholder.querySelector('p').textContent = err.message || "An unexpected error occurred.";
    } finally {
        elements.btnGenerateImage.disabled = false;
    }
}

// Render gallery
function renderGallery() {
    elements.galleryGridContainer.innerHTML = '';
    
    if (state.generatedImages.length === 0) {
        for (let i = 0; i < 4; i++) {
            const item = document.createElement('div');
            item.className = 'gallery-item';
            item.style.opacity = '0.3';
            item.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);"><i data-lucide="image" style="width:16px;"></i></div>`;
            elements.galleryGridContainer.appendChild(item);
        }
        if (window.lucide) window.lucide.createIcons();
        return;
    }
    
    state.generatedImages.forEach((img, index) => {
        const item = document.createElement('div');
        item.className = 'gallery-item';
        item.innerHTML = `<img src="${img.src}" alt="${img.prompt}" class="gallery-thumbnail">`;
        
        item.addEventListener('click', () => {
            elements.imgPlaceholder.style.display = 'none';
            elements.imgResult.src = img.src;
            elements.imagePrompt.value = img.prompt;
            elements.imgResultWrapper.style.display = 'flex';
            elements.btnGenerateImage.disabled = false;
            
            elements.presetBtns.forEach(btn => btn.classList.remove('active'));
        });
        
        elements.galleryGridContainer.appendChild(item);
    });
    
    const remaining = 4 - state.generatedImages.length;
    for (let i = 0; i < remaining; i++) {
        const item = document.createElement('div');
        item.className = 'gallery-item';
        item.style.opacity = '0.3';
        item.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-muted);"><i data-lucide="image" style="width:16px;"></i></div>`;
        elements.galleryGridContainer.appendChild(item);
    }
    if (window.lucide) window.lucide.createIcons();
}

function downloadResource(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

document.addEventListener('DOMContentLoaded', init);
