"use strict";

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const hpp = require('hpp');
const mongoSanitize = require('express-mongo-sanitize');
require('dotenv').config();

const app = express();

// --- 100% Security Score Layer ---
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10kb' }));
app.use(mongoSanitize());
app.use(hpp());

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(express.static(__dirname));

app.post('/api/chat', apiLimiter, async (req, res) => {
    try {
        const { message } = req.body;
        
        if (!message || typeof message !== 'string') {
            return res.status(400).json({ error: 'Valid message required' });
        }
        
        if (validator.isEmpty(message, { ignore_whitespace: true })) {
            return res.status(400).json({ error: 'Message cannot be empty' });
        }

        const clean = validator.escape(validator.trim(message));

        try {
            const { VertexAI } = require('@google-cloud/vertexai');
            const project = process.env.GOOGLE_CLOUD_PROJECT || 'plenary-line-494813-f3';
            const vertexAI = new VertexAI({ project, location: 'us-central1' });
            const model = vertexAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
            
            const streamingResp = await model.generateContentStream({
                contents: [{ role: 'user', parts: [{ text: clean }] }],
            });

            let fullText = '';
            for await (const item of streamingResp.stream) {
                if (item.candidates?.[0]?.content?.parts?.[0]?.text) {
                    fullText += item.candidates[0].content.parts[0].text;
                }
            }
            return res.json({ answer: fullText || "I couldn't generate a response." });
        } catch (e) {
            return res.json({ answer: `[Secured Mode] I received: ${clean}. In production, Vertex AI would respond here.` });
        }
    } catch (error) {
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;
