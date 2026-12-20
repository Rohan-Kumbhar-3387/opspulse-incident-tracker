import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

/**
 * Recomputes a service's derived operational status from its active incidents.
 * Services placed explicitly in manual maintenance remain in 'maintenance'.
 *
 * @param {string | import('mongoose').Types.ObjectId} serviceId
 * @returns {Promise<import('mongoose').Document | null>}
 */
export async function syncServiceHealth(serviceId) {
  const service = await Service.findById(serviceId);
  if (!service) return null;

  if (service.manualMaintenance) {
    if (service.status !== 'maintenance') {
      service.status = 'maintenance';
      await service.save();
    }
    return service;
  }

  const activeIncidents = await Incident.find({
    service: service._id,
    status: { $ne: 'resolved' },
  }).select('severity');

  let nextStatus = 'operational';
  if (activeIncidents.some((inc) => inc.severity === 'P1')) {
    nextStatus = 'outage';
  } else if (activeIncidents.some((inc) => inc.severity === 'P2' || inc.severity === 'P3')) {
    nextStatus = 'degraded';
  }

  if (service.status !== nextStatus) {
    service.status = nextStatus;
    await service.save();
  }

  return service;
}
