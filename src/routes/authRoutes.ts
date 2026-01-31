import express from 'express';
import { signup, signin, verifyEmail, resendVerification } from '../controllers/authController.js';
import { validateSignin, validateSignup } from '../middlewares/validateRequest.js';

const router = express.Router();

router.post('/signup', validateSignup, signup);
router.post('/signin', validateSignin, signin);
router.post('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerification);

export default router;