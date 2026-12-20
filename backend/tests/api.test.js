import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse_test';

const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { Counter, Incident } = await import('../src/models/Incident.js');
const { Service } = await import('../src/models/Service.js');

const app = createApp();

describe('OpsPulse REST API Integration Tests', () => {
  before(async () => {
    await connectDB(process.env.MONGODB_URI);
  });

  beforeEach(async () => {
    await Promise.all([
      Incident.deleteMany({}),
      Service.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
  });

  it('GET /api/health reports connected database', async () => {
    const res = await request(app).get('/api/health').expect(200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database, 'connected');
  });

  it('creates, validates, filters, and updates services cleanly', async () => {
    const createRes = await request(app)
      .post('/api/services')
      .send({
        name: 'Inference Gateway',
        environment: 'production',
        owner: 'Platform Team',
        uptimeTarget: 99.95,
        endpointUrl: 'https://api.example.com/health',
      })
      .expect(201);

    const serviceId = createRes.body.data._id;
    assert.equal(createRes.body.data.slug, 'inference-gateway-production');
    assert.equal(createRes.body.data.status, 'operational');

    // Duplicate service in same environment returns 409
    const dupRes = await request(app)
      .post('/api/services')
      .send({
        name: 'Inference Gateway',
        environment: 'production',
        owner: 'Platform Team',
      })
      .expect(409);
    assert.equal(dupRes.body.error.code, 'DUPLICATE_SERVICE');

    // Invalid payload returns structured 400 validation details
    const badRes = await request(app)
      .post('/api/services')
      .send({ name: 'A', owner: 'X', uptimeTarget: 10 })
      .expect(400);
    assert.equal(badRes.body.error.code, 'VALIDATION_ERROR');
    assert.ok(Array.isArray(badRes.body.error.details));
    assert.ok(badRes.body.error.details.length >= 2);

    // Malformed ObjectId returns 400 INVALID_ID
    const badIdRes = await request(app).get('/api/services/not-an-id').expect(400);
    assert.equal(badIdRes.body.error.code, 'INVALID_ID');

    // Filter with empty query params works seamlessly
    const listRes = await request(app)
      .get('/api/services?environment=production&status=&search=Inference')
      .expect(200);
    assert.equal(listRes.body.data.length, 1);
    assert.equal(listRes.body.data[0].activeIncidents, 0);

    // Toggling manualMaintenance switches service status to maintenance
    const patchRes = await request(app)
      .patch(`/api/services/${serviceId}`)
      .send({ manualMaintenance: true })
      .expect(200);
    assert.equal(patchRes.body.data.status, 'maintenance');
  });

  it('enforces incident lifecycle, syncs service health, and guards service deletion', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .send({
        name: 'Scheduler Core',
        environment: 'production',
        owner: 'Compute Infra',
      })
      .expect(201);
    const serviceId = svcRes.body.data._id;

    // Creating a P1 incident escalates service status to outage
    const incRes = await request(app)
      .post('/api/incidents')
      .send({
        title: 'Scheduler API returning 503 on worker lease',
        description: 'All lease requests in eu-west-1 failing with upstream timeout.',
        serviceId,
        severity: 'P1',
        assignee: 'Rohan Kumbhar',
      })
      .expect(201);

    const incidentId = incRes.body.data._id;
    assert.match(incRes.body.data.incidentCode, /^INC-\d+$/);
    assert.equal(incRes.body.data.status, 'open');
    assert.equal(incRes.body.data.timeline.length, 1);

    const serviceAfterOpen = await request(app)
      .get(`/api/services/${serviceId}`)
      .expect(200);
    assert.equal(serviceAfterOpen.body.data.status, 'outage');

    // Add investigation note
    const noteRes = await request(app)
      .post(`/api/incidents/${incidentId}/notes`)
      .send({ note: 'Restarted Redis connection pool on primary shard', actor: 'Rohan' })
      .expect(201);
    assert.equal(noteRes.body.data.timeline.length, 2);

    // Valid status transitions: open -> investigating -> resolved
    await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .send({ status: 'investigating', note: 'Analyzing thread dumps', actor: 'Rohan' })
      .expect(200);

    const resolvedRes = await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .send({
        status: 'resolved',
        note: 'Rolled back faulty config and verified health checks',
        actor: 'Rohan',
        rootCause: 'Connection pool exhaustion after v2.4 config rollout',
      })
      .expect(200);

    assert.equal(resolvedRes.body.data.status, 'resolved');
    assert.ok(resolvedRes.body.data.resolvedAt);
    assert.equal(
      resolvedRes.body.data.rootCause,
      'Connection pool exhaustion after v2.4 config rollout'
    );

    // Service returns to operational once P1 incident is resolved
    const serviceAfterResolve = await request(app)
      .get(`/api/services/${serviceId}`)
      .expect(200);
    assert.equal(serviceAfterResolve.body.data.status, 'operational');

    // Invalid transition from resolved -> mitigated is rejected
    const badTransition = await request(app)
      .patch(`/api/incidents/${incidentId}/status`)
      .send({ status: 'mitigated' })
      .expect(400);
    assert.equal(badTransition.body.error.code, 'INVALID_STATUS_TRANSITION');

    // Analytics summary reflects service and incident metrics
    const analyticsRes = await request(app).get('/api/analytics/summary').expect(200);
    assert.equal(analyticsRes.body.data.services.total, 1);
    assert.equal(analyticsRes.body.data.incidents.total, 1);
    assert.equal(analyticsRes.body.data.incidents.byStatus.resolved, 1);
    assert.equal(typeof analyticsRes.body.data.incidents.avgResolutionMinutes, 'number');

    // Deleting a service with linked incidents requires ?cascade=true
    const blockDelete = await request(app).delete(`/api/services/${serviceId}`).expect(409);
    assert.equal(blockDelete.body.error.code, 'SERVICE_HAS_INCIDENTS');

    const cascadeDelete = await request(app)
      .delete(`/api/services/${serviceId}?cascade=true`)
      .expect(200);
    assert.equal(cascadeDelete.body.data.deletedIncidents, 1);
  });

  it('reassigns an open P1 incident and updates health on both services', async () => {
    const createService = async (name) => {
      const res = await request(app)
        .post('/api/services')
        .send({ name, environment: 'production', owner: 'Platform Team' })
        .expect(201);
      return res.body.data._id;
    };

    const originalId = await createService('API Gateway');
    const targetId = await createService('Auth Service');
    const created = await request(app)
      .post('/api/incidents')
      .send({
        title: 'Login requests timing out',
        description: 'All login requests fail while waiting for token validation.',
        severity: 'P1',
        serviceId: originalId,
      })
      .expect(201);
    assert.equal(created.body.data.service.status, 'outage');

    const incidentUrl = `/api/incidents/${created.body.data._id}`;
    const updated = await request(app)
      .patch(incidentUrl)
      .send({ serviceId: targetId })
      .expect(200);
    assert.equal(updated.body.data.service._id, targetId);

    const saved = await request(app).get(incidentUrl).expect(200);
    assert.equal(saved.body.data.service._id, targetId);
    assert.equal(saved.body.data.service.status, 'outage');

    const original = await request(app).get(`/api/services/${originalId}`).expect(200);
    assert.equal(original.body.data.status, 'operational');
  });

  it('handles unknown routes and malformed JSON errors uniformly', async () => {
    const notFoundRes = await request(app).get('/api/nonexistent').expect(404);
    assert.equal(notFoundRes.body.success, false);
    assert.equal(notFoundRes.body.error.code, 'ROUTE_NOT_FOUND');

    const badJsonRes = await request(app)
      .post('/api/services')
      .set('Content-Type', 'application/json')
      .send('{"name": broken}')
      .expect(400);
    assert.equal(badJsonRes.body.error.code, 'INVALID_JSON');
  });
});
