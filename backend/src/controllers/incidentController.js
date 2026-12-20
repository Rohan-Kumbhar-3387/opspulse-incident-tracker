import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { syncServiceHealth } from '../services/serviceHealth.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ALLOWED_STATUS_TRANSITIONS } from '../utils/constants.js';
import { escapeRegex } from '../utils/escapeRegex.js';

const SERVICE_POPULATE_FIELDS = 'name slug environment status owner';

export const listIncidents = asyncHandler(async (req, res) => {
  const { search, severity, status, serviceId, environment, page, limit } =
    req.validated.query;
  const filter = {};

  if (severity) filter.severity = severity;
  if (status) filter.status = status;

  if (environment) {
    const envServices = await Service.find({ environment }).select('_id').lean();
    const envIds = envServices.map((s) => String(s._id));
    if (serviceId) {
      filter.service = envIds.includes(serviceId) ? serviceId : { $in: [] };
    } else {
      filter.service = { $in: envServices.map((s) => s._id) };
    }
  } else if (serviceId) {
    filter.service = serviceId;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { title: regex },
      { incidentCode: regex },
      { assignee: regex },
      { description: regex },
    ];
  }

  const skip = (page - 1) * limit;
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .populate('service', SERVICE_POPULATE_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: incidents,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate('service', SERVICE_POPULATE_FIELDS)
    .lean();

  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  res.json({ success: true, data: incident });
});

export const createIncident = asyncHandler(async (req, res) => {
  const { title, description, serviceId, severity, assignee, reportedBy, note } =
    req.validated.body;

  const service = await Service.findById(serviceId);
  if (!service) {
    throw new AppError('Referenced service not found', 404, 'SERVICE_NOT_FOUND');
  }

  const incident = await Incident.create({
    title,
    description,
    service: service._id,
    severity,
    status: 'open',
    assignee,
    reportedBy,
    timeline: [
      {
        status: 'open',
        note: note || `Incident opened (${severity}) for ${service.name}`,
        actor: reportedBy,
      },
    ],
  });

  await syncServiceHealth(service._id);

  const populated = await Incident.findById(incident._id)
    .populate('service', SERVICE_POPULATE_FIELDS)
    .lean();

  res.status(201).json({ success: true, data: populated });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const updates = req.validated.body;
  const incident = await Incident.findById(req.params.id);

  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  const previousServiceId = String(incident.service);
  let targetServiceId = previousServiceId;

  if (updates.serviceId && updates.serviceId !== previousServiceId) {
    const nextService = await Service.findById(updates.serviceId);
    if (!nextService) {
      throw new AppError('Referenced service not found', 404, 'SERVICE_NOT_FOUND');
    }
    incident.service = nextService._id;
    targetServiceId = String(nextService._id);
  }

  const { serviceId: _ignored, ...rest } = updates;
  Object.assign(incident, rest);
  await incident.save();

  await syncServiceHealth(targetServiceId);
  if (targetServiceId !== previousServiceId) {
    await syncServiceHealth(previousServiceId);
  }

  const populated = await Incident.findById(incident._id)
    .populate('service', SERVICE_POPULATE_FIELDS)
    .lean();

  res.json({ success: true, data: populated });
});

export const transitionIncidentStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, note, actor, rootCause } = req.validated.body;
  const incident = await Incident.findById(req.params.id);

  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  if (incident.status === nextStatus) {
    throw new AppError(
      `Incident is already in '${nextStatus}' status`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[incident.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition incident from '${incident.status}' to '${nextStatus}'`,
      400,
      'INVALID_STATUS_TRANSITION',
      { currentStatus: incident.status, allowedTransitions: allowed }
    );
  }

  const previousStatus = incident.status;
  incident.status = nextStatus;

  if (nextStatus === 'resolved') {
    incident.resolvedAt = new Date();
  } else if (previousStatus === 'resolved') {
    incident.resolvedAt = null;
  }

  if (rootCause !== undefined) {
    incident.rootCause = rootCause;
  }

  incident.timeline.push({
    status: nextStatus,
    note: note || `Status changed from ${previousStatus} to ${nextStatus}`,
    actor,
  });

  await incident.save();
  await syncServiceHealth(incident.service);

  const populated = await Incident.findById(incident._id)
    .populate('service', SERVICE_POPULATE_FIELDS)
    .lean();

  res.json({ success: true, data: populated });
});

export const addIncidentNote = asyncHandler(async (req, res) => {
  const { note, actor } = req.validated.body;
  const incident = await Incident.findById(req.params.id);

  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  incident.timeline.push({
    status: incident.status,
    note,
    actor,
  });

  await incident.save();

  const populated = await Incident.findById(incident._id)
    .populate('service', SERVICE_POPULATE_FIELDS)
    .lean();

  res.status(201).json({ success: true, data: populated });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found', 404, 'INCIDENT_NOT_FOUND');
  }

  const serviceId = incident.service;
  await incident.deleteOne();
  await syncServiceHealth(serviceId);

  res.json({ success: true, data: { deletedId: req.params.id } });
});
