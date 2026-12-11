import { Router } from 'express';
import { chatWithAI, clearChatController } from '../controllers/ai.controller';

const router = Router();

// POST /api/chat
router.post('/', chatWithAI);

// POST /api/chat/clear
router.post('/clear', clearChatController);

export default router;
