import express from 'express';
import { 
  getUserProfile, 
  updateUserProfile, 
  changePassword, 
  deleteUserAccount, 
  getAccountStats 
} from '../controllers/userController.js';
import { authenticateToken } from '../middlewares/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Profile routes
router.get('/profile', getUserProfile);
router.put('/profile', updateUserProfile);

// Account management
router.post('/change-password', changePassword);
router.delete('/account', deleteUserAccount);

// Account statistics
router.get('/stats', getAccountStats);

export default router;