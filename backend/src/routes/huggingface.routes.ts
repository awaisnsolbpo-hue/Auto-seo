import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import * as huggingFaceController from '../controllers/huggingface.controller';
import { validate } from '../middleware/validation.middleware';
import { z } from 'zod';

const router = Router();

router.use(authMiddleware);

const generateImageSchema = z.object({
  prompt: z.string().min(1).max(500),
  negativePrompt: z.string().max(500).optional(),
  numInferenceSteps: z.number().min(10).max(100).optional(),
  guidanceScale: z.number().min(1).max(20).optional(),
  width: z.number().min(256).max(1024).optional(),
  height: z.number().min(256).max(1024).optional(),
});

const transformImageSchema = z.object({
  image: z.string(), // base64 encoded image
  prompt: z.string().min(1).max(500),
  strength: z.number().min(0).max(1).optional(),
  numInferenceSteps: z.number().min(10).max(100).optional(),
});

const textToSpeechSchema = z.object({
  text: z.string().min(1).max(5000),
  speaker: z.enum(['male', 'female']).optional(),
  language: z.string().optional(),
});

const generateVideoSchema = z.object({
  prompt: z.string().min(1).max(500),
  numFrames: z.number().min(8).max(100).optional(),
  fps: z.number().min(1).max(30).optional(),
});

const imageToTextSchema = z.object({
  image: z.string(), // base64 encoded image
  maxLength: z.number().min(10).max(200).optional(),
});

const generateTextSchema = z.object({
  prompt: z.string().min(1).max(2000),
  maxLength: z.number().min(10).max(500).optional(),
  temperature: z.number().min(0).max(2).optional(),
  topP: z.number().min(0).max(1).optional(),
});

router.post('/image/generate', validate(generateImageSchema), huggingFaceController.generateImage);
router.post('/image/transform', validate(transformImageSchema), huggingFaceController.transformImage);
router.post('/image/to-text', validate(imageToTextSchema), huggingFaceController.imageToText);
router.post('/speech/text-to-speech', validate(textToSpeechSchema), huggingFaceController.textToSpeech);
router.post('/video/generate', validate(generateVideoSchema), huggingFaceController.generateVideo);
router.post('/text/generate', validate(generateTextSchema), huggingFaceController.generateText);

export default router;
