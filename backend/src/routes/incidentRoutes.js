import { Router } from 'express';
import {
  addIncidentNote,
  createIncident,
  deleteIncident,
  getIncidentById,
  listIncidents,
  transitionIncidentStatus,
  updateIncident,
} from '../controllers/incidentController.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  addNoteSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  transitionStatusSchema,
  updateIncidentSchema,
} from '../validators/incidentValidator.js';

const router = Router();

router.get('/', validate('query', listIncidentsQuerySchema), listIncidents);
router.get('/:id', validateObjectId('id'), getIncidentById);
router.post('/', validate('body', createIncidentSchema), createIncident);
router.patch('/:id', validateObjectId('id'), validate('body', updateIncidentSchema), updateIncident);
router.patch(
  '/:id/status',
  validateObjectId('id'),
  validate('body', transitionStatusSchema),
  transitionIncidentStatus
);
router.post('/:id/notes', validateObjectId('id'), validate('body', addNoteSchema), addIncidentNote);
router.delete('/:id', validateObjectId('id'), deleteIncident);

export default router;
