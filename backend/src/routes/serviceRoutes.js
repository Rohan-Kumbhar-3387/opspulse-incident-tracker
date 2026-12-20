import { Router } from 'express';
import {
  createService,
  deleteService,
  getServiceById,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import {
  createServiceSchema,
  listServicesQuerySchema,
  updateServiceSchema,
} from '../validators/serviceValidator.js';

const router = Router();

router.get('/', validate('query', listServicesQuerySchema), listServices);
router.get('/:id', validateObjectId('id'), getServiceById);
router.post('/', validate('body', createServiceSchema), createService);
router.patch('/:id', validateObjectId('id'), validate('body', updateServiceSchema), updateService);
router.delete('/:id', validateObjectId('id'), deleteService);

export default router;
