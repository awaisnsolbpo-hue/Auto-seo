import axios from 'axios';
import logger from '../../utils/logger';

export class WordPressService {
  private baseUrl: string;
  private username: string;
  private password: string;

  constructor(baseUrl: string, username: string, password: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.username = username;
    this.password = password;
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/wp-json/wp/v2`, {
        auth: {
          username: this.username,
          password: this.password,
        },
        timeout: 5000,
      });
      return response.status === 200;
    } catch (error) {
      logger.error('WordPress connection test failed:', error);
      return false;
    }
  }

  async getPosts(limit = 10, offset = 0) {
    try {
      const response = await axios.get(`${this.baseUrl}/wp-json/wp/v2/posts`, {
        params: {
          per_page: limit,
          offset,
          _embed: true,
        },
        auth: {
          username: this.username,
          password: this.password,
        },
      });

      return response.data.map((post: any) => ({
        id: post.id,
        title: post.title.rendered,
        content: post.content.rendered,
        excerpt: post.excerpt.rendered,
        slug: post.slug,
        status: post.status,
        date: post.date,
        modified: post.modified,
        link: post.link,
        featured_image: post._embedded?.['wp:featuredmedia']?.[0]?.source_url,
        author: post._embedded?.author?.[0]?.name,
        categories: post._embedded?.['wp:term']?.[0] || [],
      }));
    } catch (error: any) {
      logger.error('WordPress get posts error:', error);
      throw new Error(`Failed to fetch WordPress posts: ${error.message}`);
    }
  }

  async createPost(title: string, content: string, status: 'draft' | 'publish' = 'draft') {
    try {
      const response = await axios.post(
        `${this.baseUrl}/wp-json/wp/v2/posts`,
        {
          title,
          content,
          status,
        },
        {
          auth: {
            username: this.username,
            password: this.password,
          },
        }
      );

      return {
        id: response.data.id,
        title: response.data.title.rendered,
        link: response.data.link,
        status: response.data.status,
      };
    } catch (error: any) {
      logger.error('WordPress create post error:', error);
      throw new Error(`Failed to create WordPress post: ${error.message}`);
    }
  }

  async updatePost(postId: number, data: { title?: string; content?: string; status?: string }) {
    try {
      const response = await axios.post(
        `${this.baseUrl}/wp-json/wp/v2/posts/${postId}`,
        data,
        {
          auth: {
            username: this.username,
            password: this.password,
          },
        }
      );

      return response.data;
    } catch (error: any) {
      logger.error('WordPress update post error:', error);
      throw new Error(`Failed to update WordPress post: ${error.message}`);
    }
  }

  async getCategories() {
    try {
      const response = await axios.get(`${this.baseUrl}/wp-json/wp/v2/categories`, {
        auth: {
          username: this.username,
          password: this.password,
        },
      });

      return response.data.map((cat: any) => ({
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        count: cat.count,
      }));
    } catch (error: any) {
      logger.error('WordPress get categories error:', error);
      throw new Error(`Failed to fetch WordPress categories: ${error.message}`);
    }
  }

  async getSEOData(postId: number) {
    try {
      // Try to get Yoast SEO data if available
      const response = await axios.get(`${this.baseUrl}/wp-json/wp/v2/posts/${postId}`, {
        params: {
          _embed: true,
        },
        auth: {
          username: this.username,
          password: this.password,
        },
      });

      const post = response.data;
      
      return {
        title: post.yoast_head_json?.title || post.title.rendered,
        meta_description: post.yoast_head_json?.description || post.excerpt.rendered.replace(/<[^>]*>/g, '').substring(0, 160),
        canonical: post.yoast_head_json?.canonical || post.link,
        og_title: post.yoast_head_json?.og_title,
        og_description: post.yoast_head_json?.og_description,
        og_image: post.yoast_head_json?.og_image?.[0]?.url,
      };
    } catch (error: any) {
      logger.error('WordPress get SEO data error:', error);
      // Return basic data if Yoast is not available
      return {
        title: null,
        meta_description: null,
        canonical: null,
      };
    }
  }
}
