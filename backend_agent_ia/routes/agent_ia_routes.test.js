process.env.JWT_SECRET = 'test-secret';
process.env.JWT_ISSUER = 'trail-running-api';
process.env.JWT_AUDIENCE = 'trail-running-frontend';
process.env.AI_CHAT_RATE_LIMIT_WINDOW_MS = '60000';
process.env.AI_CHAT_RATE_LIMIT_MAX = '2';
process.env.AI_SUMMARY_RATE_LIMIT_WINDOW_MS = '60000';
process.env.AI_SUMMARY_RATE_LIMIT_MAX = '2';

jest.mock('../repositories/auth.repository', () => ({
  findActiveAccessTokenByJti: jest.fn(),
  findUserById: jest.fn()
}));
jest.mock('../services/agent_ia_services', () => ({
  chat: jest.fn()
}));
jest.mock('../services/commentSummary.service', () => ({
  getForDeparture: jest.fn()
}));

const jwt = require('jsonwebtoken');
const app = require('../app');
const authRepository = require('../repositories/auth.repository');
const agentIaService = require('../services/agent_ia_services');
const commentSummaryService = require('../services/commentSummary.service');

const DEPARTURE_ID = '507f1f77bcf86cd799439011';
const sessions = new Map();
const users = new Map();

let server;
let baseUrl;

function createUser(id) {
  users.set(id, {
    _id: id,
    role: 'USER',
    isActive: true,
    status: 'active',
    deleted_at: null,
    tokenVersion: 0
  });
}

function createToken(id) {
  createUser(id);
  const jti = `jti-${id}-${Math.random().toString(36).slice(2)}`;
  sessions.set(jti, id);

  return jwt.sign({ type: 'access', ver: 0, jti }, process.env.JWT_SECRET, {
    subject: id,
    expiresIn: '1h',
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
    algorithm: 'HS256'
  });
}

async function request(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

beforeAll((done) => {
  server = app.listen(0, '127.0.0.1', () => {
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    done();
  });
});

afterAll((done) => {
  server.close(done);
});

beforeEach(() => {
  jest.clearAllMocks();

  authRepository.findActiveAccessTokenByJti.mockImplementation(async (jti) => ({
    userId: sessions.get(jti),
    familyId: 'test-family'
  }));
  authRepository.findUserById.mockImplementation(async (id) => users.get(id));
  agentIaService.chat.mockResolvedValue('Respuesta de prueba');
  commentSummaryService.getForDeparture.mockResolvedValue({ summary: 'Resumen de prueba' });
});

describe('rutas de IA autenticadas y limitadas por usuario', () => {
  test('sin token responde 401 en chat y en el resumen', async () => {
    const chat = await request('/api/v1/agent/chat', {
      method: 'POST',
      body: { message: 'Hola' }
    });
    const summary = await request(`/api/v1/agent/comments/${DEPARTURE_ID}/summary`);

    expect(chat.status).toBe(401);
    expect(summary.status).toBe(401);
  });

  test('el chat limita por usuario y no afecta a otro usuario', async () => {
    const userA = createToken('507f1f77bcf86cd799439021');
    const userB = createToken('507f1f77bcf86cd799439022');

    const first = await request('/api/v1/agent/chat', {
      method: 'POST',
      token: userA,
      body: { message: 'Hola' }
    });
    const second = await request('/api/v1/agent/chat', {
      method: 'POST',
      token: userA,
      body: { message: 'Hola otra vez' }
    });
    const exceeded = await request('/api/v1/agent/chat', {
      method: 'POST',
      token: userA,
      body: { message: 'Tercera vez' }
    });
    const otherUser = await request('/api/v1/agent/chat', {
      method: 'POST',
      token: userB,
      body: { message: 'Hola desde otro usuario' }
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(exceeded.status).toBe(429);
    expect(otherUser.status).toBe(200);
  });

  test('el resumen limita por usuario y no afecta a otro usuario', async () => {
    const userA = createToken('507f1f77bcf86cd799439031');
    const userB = createToken('507f1f77bcf86cd799439032');
    const path = `/api/v1/agent/comments/${DEPARTURE_ID}/summary`;

    const first = await request(path, { token: userA });
    const second = await request(path, { token: userA });
    const exceeded = await request(path, { token: userA });
    const otherUser = await request(path, { token: userB });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(exceeded.status).toBe(429);
    expect(otherUser.status).toBe(200);
  });
});
