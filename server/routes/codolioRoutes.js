import express from 'express';
import { getCodolioStats, getPastActivity } from '../controllers/codolioController.js';

const router = express.Router();

// Public — live Codolio stats for the homepage coding section.
router.get('/', getCodolioStats);
router.get('/activity/:year', getPastActivity);

export default router;
