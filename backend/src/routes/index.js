import { Router } from 'express';
import mongoose from 'mongoose';
import { listSpecialties } from '../controllers/kiosk.controller.js';
import { createPatientHandler, lookupPatientHandler } from '../controllers/patient.controller.js';
import {
  getTicketHandler,
  issueTicketHandler,
  issueTicketsBatchHandler,
} from '../controllers/ticket.controller.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      dbReadyState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    },
  });
});

// 5 Kiosk endpoints (No Admin CRUD per assignment spec)
router.get('/kiosk/specialties', listSpecialties);
router.get('/patients/lookup', lookupPatientHandler);
router.post('/patients', createPatientHandler);
router.post('/tickets/issue', issueTicketHandler);
router.post('/tickets/issue-batch', issueTicketsBatchHandler);
router.get('/tickets/:ticketCode', getTicketHandler);

export default router;
