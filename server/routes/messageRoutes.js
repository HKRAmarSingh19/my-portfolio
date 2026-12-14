import express from 'express';
import {
  createMessage,
  getMessages,
  toggleRead,
  toggleStar,
  deleteMessage,
} from '../controllers/messageController.js';
import { sendMessageReply } from '../controllers/gmailController.js';
import { protect } from '../middleware/auth.js';
import { contactLimiter } from '../middleware/rateLimiters.js';
import { validate, contactSchema } from '../middleware/validate.js';

const router = express.Router();

router.post(['/', '/submit'], contactLimiter, validate(contactSchema), createMessage);
router.get('/', protect, getMessages);

router.post('/:id/reply', protect, sendMessageReply);

router.route('/:id/read').patch(protect, toggleRead);
router.route('/:id/star').patch(protect, toggleStar);
router.route('/:id').delete(protect, deleteMessage);

export default router;
