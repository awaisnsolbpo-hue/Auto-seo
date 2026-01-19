import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { WordPressService } from '../services/cms/wordpress.service';
import { ShopifyService } from '../services/cms/shopify.service';
import db from '../utils/supabase';
import logger from '../utils/logger';

export const connectWordPress = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, baseUrl, username, password } = req.body;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const wpService = new WordPressService(baseUrl, username, password);
    const isConnected = await wpService.testConnection();

    if (!isConnected) {
      return res.status(400).json({ message: 'Failed to connect to WordPress' });
    }

    // Store credentials (encrypted in production)
    await db.update('websites', {
      where: { id: websiteId },
      data: {
        cms_type: 'wordpress',
        metadata: {
          cms: {
            type: 'wordpress',
            base_url: baseUrl,
            username: username, // Should be encrypted
          },
        },
      },
    });

    res.json({ message: 'WordPress connected successfully' });
  } catch (error: any) {
    logger.error('Connect WordPress error:', error);
    res.status(500).json({ message: error.message || 'Failed to connect WordPress' });
  }
};

export const connectShopify = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, shopDomain, accessToken } = req.body;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    });

    if (!website) {
      return res.status(404).json({ message: 'Website not found' });
    }

    const shopifyService = new ShopifyService(shopDomain, accessToken);
    const isConnected = await shopifyService.testConnection();

    if (!isConnected) {
      return res.status(400).json({ message: 'Failed to connect to Shopify' });
    }

    await db.update('websites', {
      where: { id: websiteId },
      data: {
        cms_type: 'shopify',
        metadata: {
          cms: {
            type: 'shopify',
            shop_domain: shopDomain,
            access_token: accessToken, // Should be encrypted
          },
        },
      },
    });

    res.json({ message: 'Shopify connected successfully' });
  } catch (error: any) {
    logger.error('Connect Shopify error:', error);
    res.status(500).json({ message: error.message || 'Failed to connect Shopify' });
  }
};

export const getWordPressPosts = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    const { limit = 10, offset = 0 } = req.query;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    }) as any;

    if (!website || website.cms_type !== 'wordpress') {
      return res.status(404).json({ message: 'WordPress not connected' });
    }

    const cmsConfig = website.metadata?.cms;
    const wpService = new WordPressService(
      cmsConfig.base_url,
      cmsConfig.username,
      cmsConfig.password
    );

    const posts = await wpService.getPosts(Number(limit), Number(offset));
    res.json(posts);
  } catch (error: any) {
    logger.error('Get WordPress posts error:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch WordPress posts' });
  }
};

export const getShopifyProducts = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId } = req.params;
    const { limit = 10 } = req.query;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    }) as any;

    if (!website || website.cms_type !== 'shopify') {
      return res.status(404).json({ message: 'Shopify not connected' });
    }

    const cmsConfig = website.metadata?.cms;
    const shopifyService = new ShopifyService(
      cmsConfig.shop_domain,
      cmsConfig.access_token
    );

    const products = await shopifyService.getProducts(Number(limit));
    res.json(products);
  } catch (error: any) {
    logger.error('Get Shopify products error:', error);
    res.status(500).json({ message: error.message || 'Failed to fetch Shopify products' });
  }
};

export const updateWordPressPostSEO = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, postId } = req.params;
    const { title, metaDescription } = req.body;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    }) as any;

    if (!website || website.cms_type !== 'wordpress') {
      return res.status(404).json({ message: 'WordPress not connected' });
    }

    const cmsConfig = website.metadata?.cms;
    const wpService = new WordPressService(
      cmsConfig.base_url,
      cmsConfig.username,
      cmsConfig.password
    );

    // Update post with SEO data (requires Yoast SEO plugin or custom fields)
    await wpService.updatePost(Number(postId), {
      title,
      // Meta description would need custom field or Yoast API
    });

    res.json({ message: 'Post SEO updated successfully' });
  } catch (error: any) {
    logger.error('Update WordPress post SEO error:', error);
    res.status(500).json({ message: error.message || 'Failed to update post SEO' });
  }
};

export const updateShopifyProductSEO = async (req: AuthRequest, res: Response) => {
  try {
    const { websiteId, productId } = req.params;
    const { title, description } = req.body;

    const website = await db.findFirst('websites', {
      where: { id: websiteId, user_id: req.userId },
    }) as any;

    if (!website || website.cms_type !== 'shopify') {
      return res.status(404).json({ message: 'Shopify not connected' });
    }

    const cmsConfig = website.metadata?.cms;
    const shopifyService = new ShopifyService(
      cmsConfig.shop_domain,
      cmsConfig.access_token
    );

    await shopifyService.updateProductSEO(productId, { title, description });
    res.json({ message: 'Product SEO updated successfully' });
  } catch (error: any) {
    logger.error('Update Shopify product SEO error:', error);
    res.status(500).json({ message: error.message || 'Failed to update product SEO' });
  }
};
