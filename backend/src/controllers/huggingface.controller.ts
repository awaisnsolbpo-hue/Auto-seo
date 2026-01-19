import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { HuggingFaceService } from '../services/huggingface.service';
import logger from '../utils/logger';

const huggingFaceService = new HuggingFaceService();

export const generateImage = async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, negativePrompt, numInferenceSteps, guidanceScale, width, height } = req.body;

    if (!prompt) {
      return res.status(400).json({ message: 'Prompt is required' });
    }

    const result = await huggingFaceService.generateImage(prompt, {
      negativePrompt,
      numInferenceSteps,
      guidanceScale,
      width,
      height,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Generate image error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate image' });
  }
};

export const transformImage = async (req: AuthRequest, res: Response) => {
  try {
    const { image, prompt, strength, numInferenceSteps } = req.body;

    if (!image || !prompt) {
      return res.status(400).json({ message: 'Image and prompt are required' });
    }

    const result = await huggingFaceService.transformImage(image, prompt, {
      strength,
      numInferenceSteps,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Transform image error:', error);
    res.status(500).json({ message: error.message || 'Failed to transform image' });
  }
};

export const textToSpeech = async (req: AuthRequest, res: Response) => {
  try {
    const { text, speaker, language } = req.body;

    if (!text) {
      return res.status(400).json({ message: 'Text is required' });
    }

    const result = await huggingFaceService.textToSpeech(text, {
      speaker,
      language,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Text-to-speech error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate speech' });
  }
};

export const generateVideo = async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, numFrames, fps } = req.body;

    if (!prompt) {
      return res.status(400).json({ message: 'Prompt is required' });
    }

    const result = await huggingFaceService.generateVideo(prompt, {
      numFrames,
      fps,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Generate video error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate video' });
  }
};

export const imageToText = async (req: AuthRequest, res: Response) => {
  try {
    const { image, maxLength } = req.body;

    if (!image) {
      return res.status(400).json({ message: 'Image is required' });
    }

    const result = await huggingFaceService.imageToText(image, {
      maxLength,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Image-to-text error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate caption' });
  }
};

export const generateText = async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, maxLength, temperature, topP } = req.body;

    if (!prompt) {
      return res.status(400).json({ message: 'Prompt is required' });
    }

    const result = await huggingFaceService.generateText(prompt, {
      maxLength,
      temperature,
      topP,
    });

    res.json(result);
  } catch (error: any) {
    logger.error('Generate text error:', error);
    res.status(500).json({ message: error.message || 'Failed to generate text' });
  }
};
