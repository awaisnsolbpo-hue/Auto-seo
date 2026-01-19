import OpenAI from 'openai';
import db from '../utils/supabase';
import logger from '../utils/logger';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export class ContentIdeasService {
  async generateIdeas(userId: string, params: {
    websiteId?: string;
    contentType: 'social' | 'blog';
    topic?: string;
    count?: number;
  }) {
    try {
      // Get website keywords if websiteId provided
      let keywords: string[] = [];
      if (params.websiteId) {
        const websiteKeywords = await db.findMany('keywords', {
          where: { website_id: params.websiteId },
          orderBy: { search_volume: 'desc' },
          take: 10,
        });
        keywords = websiteKeywords.map((k: any) => k.keyword);
      }

      const prompt = this.buildIdeasPrompt(params, keywords);
      
      const completion = await openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are a creative content strategist. Generate engaging, actionable content ideas for social media and blogs.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.8,
        max_tokens: 1000,
      });

      const ideasText = completion.choices[0]?.message?.content || '';
      const ideas = this.parseIdeas(ideasText, params.count || 10);

      return ideas;
    } catch (error: any) {
      logger.error('Content ideas generation error:', error);
      throw new Error(`Failed to generate content ideas: ${error.message}`);
    }
  }

  private buildIdeasPrompt(params: any, keywords: string[]): string {
    let prompt = `Generate ${params.count || 10} creative content ideas for ${params.contentType} posts.\n\n`;
    
    if (params.topic) {
      prompt += `Topic focus: ${params.topic}\n`;
    }
    
    if (keywords.length > 0) {
      prompt += `Relevant keywords: ${keywords.join(', ')}\n`;
    }
    
    prompt += `\nFor each idea, provide:\n`;
    prompt += `- Title (engaging and attention-grabbing)\n`;
    prompt += `- Description (brief explanation of the content)\n`;
    prompt += `- Content type (educational, promotional, engaging, etc.)\n`;
    prompt += `- Suggested platforms (where this content would perform best)\n`;
    prompt += `- Estimated engagement (high/medium/low)\n\n`;
    prompt += `Make the ideas diverse, actionable, and relevant to SEO/digital marketing.`;

    return prompt;
  }

  private parseIdeas(text: string, count: number): any[] {
    // Parse the generated text into structured ideas
    // This is a simplified parser - in production, use more robust parsing
    const lines = text.split('\n').filter(line => line.trim());
    const ideas: any[] = [];
    let currentIdea: any = {};

    for (const line of lines) {
      if (line.match(/^\d+\./)) {
        // New idea
        if (currentIdea.title) {
          ideas.push(currentIdea);
        }
        currentIdea = { title: line.replace(/^\d+\.\s*/, '') };
      } else if (line.toLowerCase().includes('title:')) {
        currentIdea.title = line.replace(/title:\s*/i, '').trim();
      } else if (line.toLowerCase().includes('description:')) {
        currentIdea.description = line.replace(/description:\s*/i, '').trim();
      } else if (line.toLowerCase().includes('type:')) {
        currentIdea.contentType = line.replace(/type:\s*/i, '').trim();
      } else if (line.toLowerCase().includes('platforms:')) {
        currentIdea.suggestedPlatforms = line.replace(/platforms:\s*/i, '').trim().split(',').map((p: string) => p.trim());
      } else if (line.toLowerCase().includes('engagement:')) {
        currentIdea.estimatedEngagement = line.replace(/engagement:\s*/i, '').trim().toLowerCase();
      } else if (currentIdea.title && !currentIdea.description) {
        currentIdea.description = line.trim();
      }
    }

    if (currentIdea.title) {
      ideas.push(currentIdea);
    }

    // Fill in defaults for incomplete ideas
    return ideas.slice(0, count).map(idea => ({
      title: idea.title || 'Content Idea',
      description: idea.description || 'Engaging content for your audience',
      contentType: idea.contentType || 'educational',
      suggestedPlatforms: idea.suggestedPlatforms || ['facebook', 'twitter'],
      estimatedEngagement: idea.estimatedEngagement || 'medium',
    }));
  }
}
