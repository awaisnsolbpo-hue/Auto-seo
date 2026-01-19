import OpenAI from 'openai';
import db from '../utils/supabase';
import logger from '../utils/logger';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export type ContentType = 'blog_promotion' | 'seo_tip' | 'question' | 'quote' | 'behind_scenes' | 'product_highlight';
export type Tone = 'professional' | 'casual' | 'humorous' | 'inspirational';
export type HashtagStrategy = 'trending' | 'niche' | 'branded' | 'none';

interface GenerateContentParams {
  platform: string;
  contentType: ContentType;
  topic?: string;
  url?: string;
  tone: Tone;
  length: 'short' | 'medium' | 'long';
  includeCTA: boolean;
  hashtagStrategy: HashtagStrategy;
  emojiUsage: 'none' | 'minimal' | 'moderate' | 'heavy';
  hashtagsCount?: number;
}

export class SocialContentGeneratorService {
  async generateContent(params: GenerateContentParams) {
    try {
      const prompt = this.buildPrompt(params);
      
      const completion = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are an expert social media content creator specializing in SEO and digital marketing. Create engaging, platform-optimized content.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: this.getMaxTokens(params.platform, params.length),
      });

      const generatedText = completion.choices[0]?.message?.content || '';
      const suggestedHashtags = await this.generateHashtags(params);
      const suggestedImage = await this.suggestImage(params);

      return {
        generatedText: this.formatForPlatform(generatedText, params.platform),
        suggestedHashtags,
        suggestedImage,
      };
    } catch (error: any) {
      logger.error('Content generation error:', error);
      throw new Error(`Failed to generate content: ${error.message}`);
    }
  }

  private buildPrompt(params: GenerateContentParams): string {
    const platformInfo = this.getPlatformInfo(params.platform);
    const contentTypePrompts: Record<ContentType, string> = {
      blog_promotion: `Create a social media post promoting a blog article${params.url ? ` at ${params.url}` : ''}. Include a compelling hook and call-to-action.`,
      seo_tip: 'Create a helpful SEO tip post that educates the audience. Make it practical and actionable.',
      question: 'Create an engaging question post that encourages audience interaction and discussion.',
      quote: 'Create an inspirational quote post related to SEO, marketing, or business growth.',
      behind_scenes: 'Create a casual behind-the-scenes post that shows the human side of the business.',
      product_highlight: 'Create a post highlighting a product or service, focusing on benefits and value.',
    };

    let prompt = `${contentTypePrompts[params.contentType]}\n\n`;
    prompt += `Platform: ${params.platform}\n`;
    prompt += `Tone: ${params.tone}\n`;
    prompt += `Length: ${params.length} (${platformInfo.maxChars} characters max)\n`;
    if (params.topic) prompt += `Topic: ${params.topic}\n`;
    prompt += `Include CTA: ${params.includeCTA ? 'Yes' : 'No'}\n`;
    prompt += `Hashtag strategy: ${params.hashtagStrategy}\n`;
    prompt += `Emoji usage: ${params.emojiUsage}\n`;
    prompt += `\nFormat the content for ${params.platform} following their best practices.`;

    return prompt;
  }

  private getPlatformInfo(platform: string) {
    const platforms: Record<string, { maxChars: number; features: string[] }> = {
      twitter: { maxChars: 280, features: ['threads', 'polls', 'media'] },
      facebook: { maxChars: 5000, features: ['long-form', 'media', 'events'] },
      instagram: { maxChars: 2200, features: ['hashtags', 'stories', 'reels'] },
      linkedin: { maxChars: 3000, features: ['professional', 'articles', 'media'] },
      pinterest: { maxChars: 500, features: ['visual', 'boards', 'rich-pins'] },
      tiktok: { maxChars: 300, features: ['video', 'trending', 'hashtags'] },
    };

    return platforms[platform.toLowerCase()] || { maxChars: 1000, features: [] };
  }

  private getMaxTokens(platform: string, length: string): number {
    const baseTokens: Record<string, number> = {
      twitter: 100,
      facebook: 500,
      instagram: 300,
      linkedin: 400,
      pinterest: 150,
      tiktok: 100,
    };

    const multiplier: Record<string, number> = {
      short: 0.5,
      medium: 1,
      long: 1.5,
    };

    return Math.floor((baseTokens[platform.toLowerCase()] || 200) * (multiplier[length] || 1));
  }

  private formatForPlatform(text: string, platform: string): string {
    const maxChars = this.getPlatformInfo(platform).maxChars;
    if (text.length <= maxChars) return text;

    // Truncate and add ellipsis
    return text.substring(0, maxChars - 3) + '...';
  }

  private async generateHashtags(params: GenerateContentParams): Promise<string[]> {
    if (params.hashtagStrategy === 'none') return [];

    try {
      const prompt = `Generate ${params.hashtagsCount || 5} relevant hashtags for a ${params.contentType} post about ${params.topic || 'SEO and digital marketing'}. 
      Strategy: ${params.hashtagStrategy}.
      Return only the hashtags, one per line, without the # symbol.`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.8,
        max_tokens: 100,
      });

      const hashtags = completion.choices[0]?.message?.content
        ?.split('\n')
        .filter((h: string) => h.trim())
        .map((h: string) => h.trim().replace(/^#/, ''))
        .slice(0, params.hashtagsCount || 5) || [];

      return hashtags;
    } catch (error) {
      logger.error('Hashtag generation error:', error);
      return [];
    }
  }

  private async suggestImage(params: GenerateContentParams): Promise<string | null> {
    // For now, return a placeholder or use Unsplash API
    // In production, integrate with DALL-E or Unsplash
    return null;
  }
}
