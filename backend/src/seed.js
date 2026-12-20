import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { Counter, Incident } from './models/Incident.js';
import { Service } from './models/Service.js';
import { syncServiceHealth } from './services/serviceHealth.js';
import { buildServiceSlug } from './utils/slugify.js';

const SAMPLE_SERVICES = [
  {
    name: 'Auth Gateway',
    environment: 'production',
    owner: 'Identity Platform',
    uptimeTarget: 99.99,
    endpointUrl: 'https://auth.opspulse.internal/health',
    description: 'Handles OAuth2 token issuance, session validation, and RBAC claims.',
  },
  {
    name: 'GPU Scheduler API',
    environment: 'production',
    owner: 'Compute Core',
    uptimeTarget: 99.95,
    endpointUrl: 'https://scheduler.opspulse.internal/health',
    description: 'Allocates multi-node GPU workloads and monitors node heartbeats.',
  },
  {
    name: 'Billing & Metering Worker',
    environment: 'production',
    owner: 'Revenue Infra',
    uptimeTarget: 99.9,
    endpointUrl: 'https://billing.opspulse.internal/health',
    description: 'Aggregates per-minute usage telemetry and generates invoices.',
  },
  {
    name: 'Object Storage Proxy',
    environment: 'staging',
    owner: 'Storage Team',
    uptimeTarget: 99.5,
    endpointUrl: 'https://staging-storage.opspulse.internal/health',
    description: 'Presigned upload/download gateway for artifact and dataset buckets.',
    manualMaintenance: true,
  },
  {
    name: 'Notification Dispatcher',
    environment: 'development',
    owner: 'Developer Experience',
    uptimeTarget: 99.0,
    endpointUrl: 'https://dev-notify.opspulse.internal/health',
    description: 'Dispatches Slack, webhook, and email alerts for incident state changes.',
  },
];

async function seedDatabase() {
  try {
    await connectDB(env.mongodbUri);
    console.log(`[Seed] Connected to ${env.mongodbUri}`);

    await Promise.all([
      Incident.deleteMany({}),
      Service.deleteMany({}),
      Counter.deleteMany({}),
    ]);

    const createdServices = await Service.insertMany(
      SAMPLE_SERVICES.map((svc) => ({
        ...svc,
        slug: buildServiceSlug(svc.name, svc.environment),
        status: svc.manualMaintenance ? 'maintenance' : 'operational',
      }))
    );

    const [authSvc, gpuSvc, billingSvc, storageSvc] = createdServices;
    const now = Date.now();
    const minutesAgo = (m) => new Date(now - m * 60 * 1000);

    const sampleIncidents = [
      {
        title: 'Elevated 502 responses on GPU node heartbeat endpoint',
        description:
          'Workers in ap-south-1 reported intermittent 502 Bad Gateway responses while renewing lease heartbeats under burst traffic.',
        service: gpuSvc._id,
        severity: 'P1',
        status: 'investigating',
        assignee: 'Rohan Kumbhar',
        reportedBy: 'Prometheus Alertmanager',
        createdAt: minutesAgo(42),
        timeline: [
          {
            status: 'open',
            note: 'Alert triggered: 5xx rate exceeded 3% threshold over 5m window.',
            actor: 'Prometheus Alertmanager',
            createdAt: minutesAgo(42),
          },
          {
            status: 'investigating',
            note: 'Inspecting ingress connection pool saturation and upstream keepalive timeouts.',
            actor: 'Rohan Kumbhar',
            createdAt: minutesAgo(30),
          },
        ],
      },
      {
        title: 'Token refresh latency spike above 800ms p95',
        description:
          'OAuth refresh endpoint p95 latency rose from 65ms to 840ms following Redis replica failover.',
        service: authSvc._id,
        severity: 'P2',
        status: 'mitigated',
        assignee: 'Aarav Mehta',
        reportedBy: 'Synthetic Probe',
        rootCause: 'Stale DNS cache on two auth pods pointing to demoted Redis replica.',
        createdAt: minutesAgo(140),
        timeline: [
          {
            status: 'open',
            note: 'Synthetic login probe breached 500ms SLA across EU region.',
            actor: 'Synthetic Probe',
            createdAt: minutesAgo(140),
          },
          {
            status: 'investigating',
            note: 'Correlated latency jump with Redis failover event at 09:05 UTC.',
            actor: 'Aarav Mehta',
            createdAt: minutesAgo(125),
          },
          {
            status: 'mitigated',
            note: 'Recycled affected auth pods; p95 latency stabilized back at 72ms.',
            actor: 'Aarav Mehta',
            createdAt: minutesAgo(85),
          },
        ],
      },
      {
        title: 'Hourly usage aggregation job delayed by 12 minutes',
        description:
          'Batch aggregation queue backed up due to lock contention on monthly rollup documents.',
        service: billingSvc._id,
        severity: 'P3',
        status: 'resolved',
        assignee: 'Priya Nair',
        reportedBy: 'Cron Monitor',
        rootCause: 'Missing compound index on usage_events(tenantId, bucketStart).',
        createdAt: minutesAgo(320),
        resolvedAt: minutesAgo(265),
        timeline: [
          {
            status: 'open',
            note: 'Aggregation lag alert fired after queue depth crossed 10,000 events.',
            actor: 'Cron Monitor',
            createdAt: minutesAgo(320),
          },
          {
            status: 'investigating',
            note: 'MongoDB profiler flagged collection scan on usage_events.',
            actor: 'Priya Nair',
            createdAt: minutesAgo(300),
          },
          {
            status: 'resolved',
            note: 'Created background compound index and drained backlog completely.',
            actor: 'Priya Nair',
            createdAt: minutesAgo(265),
          },
        ],
      },
      {
        title: 'Staging presigned URL clock skew warning',
        description:
          'Minor NTP drift detected on staging storage proxy node causing sporadic signature retries.',
        service: storageSvc._id,
        severity: 'P4',
        status: 'open',
        assignee: 'Unassigned',
        reportedBy: 'Node Exporter',
        createdAt: minutesAgo(20),
        timeline: [
          {
            status: 'open',
            note: 'Clock drift exceeded 1.5s warning threshold in staging.',
            actor: 'Node Exporter',
            createdAt: minutesAgo(20),
          },
        ],
      },
    ];

    for (const item of sampleIncidents) {
      await Incident.create(item);
    }

    await Promise.all(createdServices.map((svc) => syncServiceHealth(svc._id)));

    console.log(
      `[Seed] Seeded ${createdServices.length} services and ${sampleIncidents.length} incidents.`
    );
  } catch (err) {
    console.error('[SeedError]', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

seedDatabase();
