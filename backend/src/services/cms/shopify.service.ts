import axios from 'axios';
import logger from '../../utils/logger';

export class ShopifyService {
  private shopDomain: string;
  private accessToken: string;
  private apiVersion: string;

  constructor(shopDomain: string, accessToken: string, apiVersion = '2024-01') {
    this.shopDomain = shopDomain.replace(/\.myshopify\.com$/, '');
    this.accessToken = accessToken;
    this.apiVersion = apiVersion;
  }

  private getBaseUrl(): string {
    return `https://${this.shopDomain}.myshopify.com/admin/api/${this.apiVersion}`;
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.getBaseUrl()}/shop.json`, {
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
        },
        timeout: 5000,
      });
      return response.status === 200;
    } catch (error) {
      logger.error('Shopify connection test failed:', error);
      return false;
    }
  }

  async getProducts(limit = 10) {
    try {
      const response = await axios.get(`${this.getBaseUrl()}/products.json`, {
        params: {
          limit,
        },
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
        },
      });

      return response.data.products.map((product: any) => ({
        id: product.id,
        title: product.title,
        handle: product.handle,
        description: product.body_html,
        vendor: product.vendor,
        product_type: product.product_type,
        tags: product.tags,
        status: product.status,
        created_at: product.created_at,
        updated_at: product.updated_at,
        images: product.images.map((img: any) => ({
          src: img.src,
          alt: img.alt,
        })),
        variants: product.variants.map((v: any) => ({
          id: v.id,
          title: v.title,
          price: v.price,
          sku: v.sku,
        })),
      }));
    } catch (error: any) {
      logger.error('Shopify get products error:', error);
      throw new Error(`Failed to fetch Shopify products: ${error.message}`);
    }
  }

  async getProduct(productId: string) {
    try {
      const response = await axios.get(`${this.getBaseUrl()}/products/${productId}.json`, {
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
        },
      });

      const product = response.data.product;
      return {
        id: product.id,
        title: product.title,
        handle: product.handle,
        description: product.body_html,
        seo_title: product.metafields_global_title_tag,
        seo_description: product.metafields_global_description_tag,
        images: product.images,
        variants: product.variants,
      };
    } catch (error: any) {
      logger.error('Shopify get product error:', error);
      throw new Error(`Failed to fetch Shopify product: ${error.message}`);
    }
  }

  async updateProductSEO(productId: string, seoData: {
    title?: string;
    description?: string;
  }) {
    try {
      const response = await axios.put(
        `${this.getBaseUrl()}/products/${productId}.json`,
        {
          product: {
            metafields_global_title_tag: seoData.title,
            metafields_global_description_tag: seoData.description,
          },
        },
        {
          headers: {
            'X-Shopify-Access-Token': this.accessToken,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data.product;
    } catch (error: any) {
      logger.error('Shopify update product SEO error:', error);
      throw new Error(`Failed to update Shopify product SEO: ${error.message}`);
    }
  }

  async getBlogs() {
    try {
      const response = await axios.get(`${this.getBaseUrl()}/blogs.json`, {
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
        },
      });

      return response.data.blogs.map((blog: any) => ({
        id: blog.id,
        title: blog.title,
        handle: blog.handle,
        commentable: blog.commentable,
        created_at: blog.created_at,
        updated_at: blog.updated_at,
      }));
    } catch (error: any) {
      logger.error('Shopify get blogs error:', error);
      throw new Error(`Failed to fetch Shopify blogs: ${error.message}`);
    }
  }

  async getBlogArticles(blogId: string, limit = 10) {
    try {
      const response = await axios.get(`${this.getBaseUrl()}/blogs/${blogId}/articles.json`, {
        params: { limit },
        headers: {
          'X-Shopify-Access-Token': this.accessToken,
        },
      });

      return response.data.articles.map((article: any) => ({
        id: article.id,
        title: article.title,
        handle: article.handle,
        content: article.body_html,
        excerpt: article.summary,
        author: article.author,
        published_at: article.published_at,
        created_at: article.created_at,
        updated_at: article.updated_at,
        image: article.image,
        tags: article.tags,
      }));
    } catch (error: any) {
      logger.error('Shopify get blog articles error:', error);
      throw new Error(`Failed to fetch Shopify blog articles: ${error.message}`);
    }
  }

  async updateArticleSEO(articleId: string, seoData: {
    title?: string;
    description?: string;
  }) {
    try {
      const response = await axios.put(
        `${this.getBaseUrl()}/articles/${articleId}.json`,
        {
          article: {
            metafields_global_title_tag: seoData.title,
            metafields_global_description_tag: seoData.description,
          },
        },
        {
          headers: {
            'X-Shopify-Access-Token': this.accessToken,
            'Content-Type': 'application/json',
          },
        }
      );

      return response.data.article;
    } catch (error: any) {
      logger.error('Shopify update article SEO error:', error);
      throw new Error(`Failed to update Shopify article SEO: ${error.message}`);
    }
  }
}
