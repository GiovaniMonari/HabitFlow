const { test } = require('node:test');
const assert = require('node:assert/strict');

const { AuthService } = require('../src/auth/auth.service');
const { HabitsService } = require('../src/habits/habits.service');
const { NotificationsService } = require('../src/notifications/notifications.service');
const bcrypt = require('bcrypt');

const statusIs = (status) => (error) => error && error.getStatus?.() === status;

test('auth: register stores a password hash and returns a signed access token', async () => {
  process.env.JWT_ACCESS_SECRET = 'test-secret-with-at-least-thirty-two-bytes';
  const createdUser = { id: 'user-1', name: 'Teste', email: 'teste@example.com' };
  const prisma = {
    user: {
      findUnique: async () => null,
      create: async ({ data }) => {
        assert.equal(data.email, 'teste@example.com');
        assert.notEqual(data.passwordHash, 'Password123');
        return createdUser;
      },
    },
  };
  const jwt = {
    signAsync: async (payload, options) => {
      assert.deepEqual(payload, { sub: 'user-1', email: 'teste@example.com' });
      assert.equal(options.expiresIn, '30m');
      return 'signed-token';
    },
  };

  const result = await new AuthService(prisma, jwt).register({
    name: 'Teste',
    email: 'TESTE@example.com',
    password: 'Password123',
  });

  assert.equal(result.accessToken, 'signed-token');
  assert.deepEqual(result.user, createdUser);
});

test('auth: duplicate registration is rejected', async () => {
  const prisma = { user: { findUnique: async () => ({ id: 'existing' }) } };
  const service = new AuthService(prisma, { signAsync: async () => 'unused' });
  await assert.rejects(
    service.register({ name: 'Teste', email: 'exists@example.com', password: 'Password123' }),
    statusIs(409),
  );
});

test('auth: invalid credentials are rejected without issuing a token', async () => {
  const passwordHash = await bcrypt.hash('CorrectPassword123', 4);
  const prisma = { user: { findUnique: async () => ({ id: 'user-1', passwordHash }) } };
  const service = new AuthService(prisma, { signAsync: async () => 'unused' });
  await assert.rejects(
    service.login({ email: 'teste@example.com', password: 'wrong-password' }),
    statusIs(401),
  );
});

test('habits: creates a daily habit with the service defaults', async () => {
  let received;
  const prisma = {
    habit: {
      create: async (args) => {
        received = args;
        return { id: 'habit-1', ...args.data };
      },
    },
  };
  const result = await new HabitsService(prisma).create('user-1', { name: 'Ler' });

  assert.equal(received.data.userId, 'user-1');
  assert.equal(received.data.frequency, 'DAILY');
  assert.deepEqual(received.data.weekdays, []);
  assert.equal(received.data.color, '#2563EB');
  assert.equal(result.name, 'Ler');
});

test('habits: rejects invalid custom schedules', async () => {
  const prisma = { habit: { create: async () => assert.fail('must not create') } };
  const service = new HabitsService(prisma);

  await assert.rejects(
    service.create('user-1', { name: 'Treinar', frequency: 'CUSTOM', weekdays: [] }),
    statusIs(400),
  );
  await assert.rejects(
    service.create('user-1', { name: 'Treinar', frequency: 'CUSTOM', weekdays: [1, 1] }),
    statusIs(400),
  );
  await assert.rejects(
    service.create('user-1', { name: 'Treinar', frequency: 'CUSTOM', weekdays: [7] }),
    statusIs(400),
  );
});

test('habits: partial update preserves a custom schedule', async () => {
  let updateArgs;
  const existing = { id: 'habit-1', userId: 'user-1', frequency: 'CUSTOM', weekdays: [1, 3] };
  const prisma = {
    habit: {
      findUnique: async () => existing,
      update: async (args) => {
        updateArgs = args;
        return { ...existing, ...args.data };
      },
    },
  };

  await new HabitsService(prisma).update('user-1', 'habit-1', { name: 'Novo nome' });
  assert.equal(updateArgs.data.name, 'Novo nome');
  assert.equal(updateArgs.data.frequency, undefined);
  assert.equal(updateArgs.data.weekdays, undefined);
});

test('habits: completion rejects impossible calendar dates', async () => {
  const prisma = {
    habit: { findUnique: async () => ({ id: 'habit-1', userId: 'user-1', frequency: 'DAILY', weekdays: [] }) },
    habitCompletion: { upsert: async () => assert.fail('must not complete') },
  };
  await assert.rejects(
    new HabitsService(prisma).complete('user-1', 'habit-1', '2026-02-30'),
    statusIs(400),
  );
});

test('habits: users cannot modify another user\'s habit', async () => {
  const prisma = {
    habit: { findUnique: async () => ({ id: 'habit-1', userId: 'owner-2' }) },
  };
  await assert.rejects(
    new HabitsService(prisma).remove('user-1', 'habit-1'),
    statusIs(403),
  );
});

test('notifications: accepts a trusted HTTPS provider and creates an owned subscription', async () => {
  let createArgs;
  const prisma = {
    pushSubscription: {
      findUnique: async () => null,
      create: async (args) => {
        createArgs = args;
        return { id: 'subscription-1' };
      },
    },
  };
  const result = await new NotificationsService(prisma).subscribe('user-1', {
    endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
    keys: { p256dh: 'public-key', auth: 'auth-key' },
  });

  assert.equal(result.id, 'subscription-1');
  assert.equal(createArgs.data.userId, 'user-1');
});

test('notifications: rejects untrusted endpoints', async () => {
  const prisma = { pushSubscription: { findUnique: async () => null, create: async () => assert.fail('must not create') } };
  await assert.rejects(
    new NotificationsService(prisma).subscribe('user-1', {
      endpoint: 'https://attacker.example/collect',
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    }),
    statusIs(400),
  );
});

test('notifications: does not transfer a subscription between users', async () => {
  const prisma = {
    pushSubscription: {
      findUnique: async () => ({ id: 'subscription-1', userId: 'owner-2' }),
      update: async () => assert.fail('must not transfer ownership'),
      create: async () => assert.fail('must not recreate'),
    },
  };
  await assert.rejects(
    new NotificationsService(prisma).subscribe('user-1', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    }),
    statusIs(409),
  );
});

test('auth: logout revokes the access token by storing only its SHA-256 hash', async () => {
  const { createHash } = require('node:crypto');
  let stored;
  let cleaned = false;
  const prisma = {
    revokedAccessToken: {
      upsert: async (args) => { stored = args; return {}; },
      deleteMany: async () => { cleaned = true; return { count: 0 }; },
    },
  };
  const jwt = { decode: () => ({ exp: Math.floor(Date.now() / 1000) + 600 }) };
  const token = 'opaque-test-access-token';
  const result = await new AuthService(prisma, jwt).logout(token);

  assert.equal(result.success, true);
  assert.equal(stored.where.tokenHash, createHash('sha256').update(token).digest('hex'));
  assert.notEqual(stored.where.tokenHash, token);
  assert.equal(cleaned, true);
});
