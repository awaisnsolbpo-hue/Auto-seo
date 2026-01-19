import axios, { AxiosInstance } from 'axios';
import logger from '../utils/logger';

// Popular free Hugging Face models
const MODELS = {
  // Text-to-Image
  TEXT_TO_IMAGE: 'runwayml/stable-diffusion-v1-5',
  IMAGE_TO_IMAGE: 'runwayml/stable-diffusion-v1-5',
  
  // Text-to-Speech
  TEXT_TO_SPEECH: 'facebook/mms-tts-eng',
  TTS_MALE: 'jbetker/tortoisettts',
  TTS_FEMALE: 'facebook/tts_en-US_cv_48k_tts_models',
  
  // Video Generation (limited free models)
  VIDEO_GENERATION: 'damo-vilab/text-to-video-ms-1.7b',
  
  // Image-to-Text (Captioning)
  IMAGE_TO_TEXT: 'Salesforce/blip-image-captioning-base',
  
  // Text Generation
  TEXT_GENERATION: 'gpt2',
} as const;

export class HuggingFaceService {
  private apiUrl = 'https://api-inference.huggingface.co/models';
  private client: AxiosInstance;
  private apiKey: string | null;

  constructor() {
    this.apiKey = process.env.HUGGINGFACE_API_KEY || null;
    
    this.client = axios.create({
      baseURL: this.apiUrl,
      headers: {
        ...(this.apiKey && { Authorization: `Bearer ${this.apiKey}` }),
        'Content-Type': 'application/json',
      },
      timeout: 120000, // 2 minutes for video/image generation
    });
  }

  /**
   * Generate image from text prompt
   */
  async generateImage(prompt: string, options?: {
    negativePrompt?: string;
    numInferenceSteps?: number;
    guidanceScale?: number;
    width?: number;
    height?: number;
  }) {
    try {
      logger.info(`Generating image with prompt: ${prompt}`);
      
      const response = await this.client.post(
        `/${MODELS.TEXT_TO_IMAGE}`,
        {
          inputs: prompt,
          parameters: {
            negative_prompt: options?.negativePrompt || 'blurry, low quality, distorted',
            num_inference_steps: options?.numInferenceSteps || 30,
            guidance_scale: options?.guidanceScale || 7.5,
            width: options?.width || 512,
            height: options?.height || 512,
          },
        },
        { responseType: 'arraybuffer' }
      );

      // Convert arraybuffer to base64
      const imageBuffer = Buffer.from(response.data);
      const base64Image = imageBuffer.toString('base64');
      
      return {
        image: base64Image,
        mimeType: 'image/png',
        prompt,
        model: MODELS.TEXT_TO_IMAGE,
      };
    } catch (error: any) {
      logger.error('Image generation error:', error);
      
      // Handle rate limiting and model loading
      if (error.response?.status === 503) {
        throw new Error('Model is loading, please try again in a few moments');
      }
      
      throw new Error(`Failed to generate image: ${error.response?.data?.error || error.message}`);
    }
  }

  /**
   * Transform image using image-to-image model
   */
  async transformImage(imageBase64: string, prompt: string, options?: {
    strength?: number;
    numInferenceSteps?: number;
  }) {
    try {
      logger.info(`Transforming image with prompt: ${prompt}`);
      
      // Convert base64 to buffer
      const imageBuffer = Buffer.from(imageBase64, 'base64');
      
      const response = await this.client.post(
        `/${MODELS.IMAGE_TO_IMAGE}`,
        {
          inputs: imageBuffer.toString('base64'),
          parameters: {
            prompt,
            strength: options?.strength || 0.8,
            num_inference_steps: options?.numInferenceSteps || 30,
          },
        },
        { responseType: 'arraybuffer' }
      );

      const resultBuffer = Buffer.from(response.data);
      const base64Image = resultBuffer.toString('base64');
      
      return {
        image: base64Image,
        mimeType: 'image/png',
        prompt,
        model: MODELS.IMAGE_TO_IMAGE,
      };
    } catch (error: any) {
      logger.error('Image transformation error:', error);
      throw new Error(`Failed to transform image: ${error.response?.data?.error || error.message}`);
    }
  }

  /**
   * Generate speech from text (Text-to-Speech)
   */
  async textToSpeech(text: string, options?: {
    speaker?: 'male' | 'female';
    language?: string;
  }) {
    try {
      logger.info(`Generating speech for text: ${text.substring(0, 50)}...`);
      
      // Use appropriate model based on speaker preference
      const model = options?.speaker === 'male' 
        ? MODELS.TTS_MALE 
        : MODELS.TEXT_TO_SPEECH;

      const response = await this.client.post(
        `/${model}`,
        {
          inputs: text,
          parameters: {
            ...(options?.language && { language: options.language }),
          },
        },
        { responseType: 'arraybuffer' }
      );

      const audioBuffer = Buffer.from(response.data);
      const base64Audio = audioBuffer.toString('base64');
      
      return {
        audio: base64Audio,
        mimeType: 'audio/wav',
        text,
        model,
      };
    } catch (error: any) {
      logger.error('Text-to-speech error:', error);
      
      if (error.response?.status === 503) {
        throw new Error('Model is loading, please try again in a few moments');
      }
      
      throw new Error(`Failed to generate speech: ${error.response?.data?.error || error.message}`);
    }
  }

  /**
   * Generate video from text prompt
   */
  async generateVideo(prompt: string, options?: {
    numFrames?: number;
    fps?: number;
  }) {
    try {
      logger.info(`Generating video with prompt: ${prompt}`);
      
      const response = await this.client.post(
        `/${MODELS.VIDEO_GENERATION}`,
        {
          inputs: prompt,
          parameters: {
            num_frames: options?.numFrames || 24,
            fps: options?.fps || 8,
          },
        },
        { responseType: 'arraybuffer' }
      );

      const videoBuffer = Buffer.from(response.data);
      const base64Video = videoBuffer.toString('base64');
      
      return {
        video: base64Video,
        mimeType: 'video/mp4',
        prompt,
        model: MODELS.VIDEO_GENERATION,
      };
    } catch (error: any) {
      logger.error('Video generation error:', error);
      
      if (error.response?.status === 503) {
        throw new Error('Model is loading, please try again in a few moments');
      }
      
      throw new Error(`Failed to generate video: ${error.response?.data?.error || error.message}`);
    }
  }

  /**
   * Generate caption for an image (Image-to-Text)
   */
  async imageToText(imageBase64: string, options?: {
    maxLength?: number;
  }) {
    try {
      logger.info('Generating caption for image');
      
      const imageBuffer = Buffer.from(imageBase64, 'base64');
      
      const response = await this.client.post(
        `/${MODELS.IMAGE_TO_TEXT}`,
        {
          inputs: imageBuffer.toString('base64'),
          parameters: {
            max_length: options?.maxLength || 50,
          },
        }
      );

      const caption = response.data?.[0]?.generated_text || 'No caption generated';
      
      return {
        caption: caption.trim(),
        model: MODELS.IMAGE_TO_TEXT,
      };
    } catch (error: any) {
      logger.error('Image captioning error:', error);
      throw new Error(`Failed to generate caption: ${error.response?.data?.error || error.message}`);
    }
  }

  /**
   * Generate text using language model
   */
  async generateText(prompt: string, options?: {
    maxLength?: number;
    temperature?: number;
    topP?: number;
  }) {
    try {
      logger.info(`Generating text with prompt: ${prompt.substring(0, 50)}...`);
      
      const response = await this.client.post(
        `/${MODELS.TEXT_GENERATION}`,
        {
          inputs: prompt,
          parameters: {
            max_length: options?.maxLength || 100,
            temperature: options?.temperature || 0.7,
            top_p: options?.topP || 0.9,
            return_full_text: false,
          },
        }
      );

      const generatedText = response.data?.[0]?.generated_text || prompt;
      
      return {
        text: generatedText.trim(),
        prompt,
        model: MODELS.TEXT_GENERATION,
      };
    } catch (error: any) {
      logger.error('Text generation error:', error);
      throw new Error(`Failed to generate text: ${error.response?.data?.error || error.message}`);
    }
  }
}
