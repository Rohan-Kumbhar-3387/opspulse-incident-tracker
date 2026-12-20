import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { syncServiceHealth } from '../services/serviceHealth.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { buildServiceSlug } from '../utils/slugify.js';

export const listServices = asyncHandler(async (req, res) => {
  const { environment, status, search } = req.validated.query;
  const filter = {};

  if (environment) filter.environment = environment;
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { owner: regex }, { description: regex }];
  }

  const [services, incidentCounts] = await Promise.all([
    Service.find(filter).sort({ createdAt: -1 }).lean(),
    Incident.aggregate([
      {
        $group: {
          _id: '$service',
          totalIncidents: { $sum: 1 },
          activeIncidents: {
            $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countsByService = new Map(
    incidentCounts.map((row) => [
      String(row._id),
      {
        totalIncidents: row.totalIncidents,
        activeIncidents: row.activeIncidents,
      },
    ])
  );

  const enriched = services.map((svc) => {
    const counts = countsByService.get(String(svc._id)) || {
      totalIncidents: 0,
      activeIncidents: 0,
    };
    return { ...svc, ...counts };
  });

  res.json({ success: true, data: enriched });
});

export const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).lean();
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const recentIncidents = await Incident.find({ service: service._id })
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  res.json({
    success: true,
    data: {
      ...service,
      recentIncidents,
    },
  });
});

export const createService = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  const slug = buildServiceSlug(payload.name, payload.environment);

  const existing = await Service.findOne({ slug });
  if (existing) {
    throw new AppError(
      `Service "${payload.name}" already exists in ${payload.environment}`,
      409,
      'DUPLICATE_SERVICE'
    );
  }

  const service = await Service.create({
    ...payload,
    slug,
    status: payload.manualMaintenance ? 'maintenance' : 'operational',
  });

  res.status(201).json({ success: true, data: service });
});

export const updateService = asyncHandler(async (req, res) => {
  const updates = req.validated.body;
  const service = await Service.findById(req.params.id);

  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const nextName = updates.name ?? service.name;
  const nextEnv = updates.environment ?? service.environment;
  const nextSlug = buildServiceSlug(nextName, nextEnv);

  if (nextSlug !== service.slug) {
    const conflict = await Service.findOne({ slug: nextSlug, _id: { $ne: service._id } });
    if (conflict) {
      throw new AppError(
        `Service "${nextName}" already exists in ${nextEnv}`,
        409,
        'DUPLICATE_SERVICE'
      );
    }
    service.slug = nextSlug;
  }

  Object.assign(service, updates);
  await service.save();

  const synced = await syncServiceHealth(service._id);
  res.json({ success: true, data: synced });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const linkedCount = await Incident.countDocuments({ service: service._id });
  const cascade = req.query.cascade === 'true';

  if (linkedCount > 0 && !cascade) {
    throw new AppError(
      `Cannot delete service with ${linkedCount} linked incident(s). Pass ?cascade=true to remove them together.`,
      409,
      'SERVICE_HAS_INCIDENTS'
    );
  }

  if (cascade && linkedCount > 0) {
    await Incident.deleteMany({ service: service._id });
  }

  await service.deleteOne();
  res.json({
    success: true,
    data: { deletedId: req.params.id, deletedIncidents: cascade ? linkedCount : 0 },
  });
});
