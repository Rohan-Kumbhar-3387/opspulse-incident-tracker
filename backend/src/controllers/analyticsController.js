import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  SERVICE_STATUSES,
} from '../utils/constants.js';

function mapCounts(rows, keys) {
  const result = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) {
    if (row._id in result) {
      result[row._id] = row.count;
    }
  }
  return result;
}

export const getAnalyticsSummary = asyncHandler(async (_req, res) => {
  const [
    serviceStatusRows,
    incidentStatusRows,
    activeSeverityRows,
    mttrRows,
    recentIncidents,
  ] = await Promise.all([
    Service.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
      {
        $project: {
          durationMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgDurationMs: { $avg: '$durationMs' },
        },
      },
    ]),
    Incident.find()
      .populate('service', 'name environment status')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const servicesByStatus = mapCounts(serviceStatusRows, SERVICE_STATUSES);
  const totalServices = Object.values(servicesByStatus).reduce((a, b) => a + b, 0);

  const incidentsByStatus = mapCounts(incidentStatusRows, INCIDENT_STATUSES);
  const totalIncidents = Object.values(incidentsByStatus).reduce((a, b) => a + b, 0);
  const activeIncidents = totalIncidents - incidentsByStatus.resolved;

  const activeBySeverity = mapCounts(activeSeverityRows, INCIDENT_SEVERITIES);
  const avgDurationMs = mttrRows[0]?.avgDurationMs ?? null;
  const avgResolutionMinutes =
    avgDurationMs !== null ? Math.round(avgDurationMs / 60000) : null;

  res.json({
    success: true,
    data: {
      services: {
        total: totalServices,
        byStatus: servicesByStatus,
      },
      incidents: {
        total: totalIncidents,
        active: activeIncidents,
        byStatus: incidentsByStatus,
        activeBySeverity,
        avgResolutionMinutes,
      },
      recentIncidents,
    },
  });
});
