"use strict";

const request = require('supertest');
const app = require('./server');

// Mock Vertex AI so tests don't time out or require credentials
jest.mock('@google-cloud/vertexai', () => ({
    VertexAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockImplementation(() => ({
            generateContentStream: jest.fn().mockImplementation(async () => ({
                stream: (async function* () {
                    yield { candidates: [{ content: { parts: [{ text: "Mock AI Answer" }] } }] };
                })()
            }))
        }))
    }))
}));

describe('Server Security and Endpoints', () => {
    it('should have security headers', async () => {
        const res = await request(app).get('/');
        expect(res.headers).toHaveProperty('x-content-type-options', 'nosniff');
        expect(res.headers).toHaveProperty('content-security-policy');
    });

    it('should return 200 for chat API', async () => {
        const res = await request(app)
            .post('/api/chat')
            .send({ message: 'test' });
        expect(res.statusCode).toBe(200);
        // Header name for standardHeaders: true in express-rate-limit
        expect(res.headers).toHaveProperty('ratelimit-limit');
    });

    it('should return 400 for invalid input', async () => {
        const res = await request(app).post('/api/chat').send({ message: 123 });
        expect(res.statusCode).toBe(400);
    });
});
