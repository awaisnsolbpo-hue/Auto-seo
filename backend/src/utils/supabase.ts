import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { TableName, TableTypeMap } from '../types/database';

// Ensure environment variables are loaded
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
  const missing = [];
  if (!process.env.SUPABASE_URL) missing.push('SUPABASE_URL');
  if (!process.env.SUPABASE_ANON_KEY) missing.push('SUPABASE_ANON_KEY');
  throw new Error(
    `Missing Supabase environment variables: ${missing.join(', ')} are required. ` +
    `Please check your .env file in the backend directory.`
  );
}

// Create Supabase client
const supabase: SupabaseClient = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: false, // We handle auth with JWT
    },
  }
);

// Helper function to convert Supabase error to user-friendly message
function handleError(error: any): never {
  if (error?.code === 'PGRST116') {
    throw new Error('Record not found');
  }
  throw error;
}

// Database interface similar to Prisma for easy migration
class Database {
  // Find many - overload for known table names
  async findMany<T extends TableName>(
    table: T,
    options?: {
      where?: Partial<TableTypeMap[T]> | ((item: TableTypeMap[T]) => boolean);
      orderBy?: { [key: string]: 'asc' | 'desc' };
      take?: number;
      include?: Record<string, any>;
    }
  ): Promise<TableTypeMap[T][]>;
  // Find many - fallback for unknown table names
  async findMany<T extends Record<string, any>>(
    table: string,
    options?: {
      where?: Partial<T> | ((item: T) => boolean);
      orderBy?: { [key: string]: 'asc' | 'desc' };
      take?: number;
      include?: Record<string, any>;
    }
  ): Promise<T[]>;
  // Implementation
  async findMany(
    table: TableName | string,
    options?: {
      where?: any;
      orderBy?: { [key: string]: 'asc' | 'desc' };
      take?: number;
      include?: Record<string, any>;
    }
  ): Promise<any[]> {
    let query = supabase.from(table).select('*');

    // Apply where filter
    if (options?.where && typeof options.where === 'object') {
      for (const [key, value] of Object.entries(options.where)) {
        if (value === undefined || value === null) continue;
        
        if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
          // Handle operators like { gte: date } or { in: [...] }
          if ('in' in value && Array.isArray(value.in)) {
            query = query.in(key, value.in);
          } else if ('gte' in value) {
            query = query.gte(key, value.gte);
          } else if ('lte' in value) {
            query = query.lte(key, value.lte);
          } else if ('gt' in value) {
            query = query.gt(key, value.gt);
          } else if ('lt' in value) {
            query = query.lt(key, value.lt);
          } else if ('neq' in value) {
            query = query.neq(key, value.neq);
          } else {
            query = query.eq(key, value);
          }
        } else {
          query = query.eq(key, value);
        }
      }
    }

    // Apply ordering
    if (options?.orderBy) {
      const [key, direction] = Object.entries(options.orderBy)[0];
      query = query.order(key, { ascending: direction === 'asc' });
    }

    // Apply limit
    if (options?.take) {
      query = query.limit(options.take);
    }

    const { data, error } = await query;

    if (error) {
      handleError(error);
    }

    let results = (data || []) as any[];

    // Apply function-based where filter if provided
    if (options?.where && typeof options.where === 'function') {
      results = results.filter(options.where);
    }

    // Handle includes (relations)
    if (options?.include && results.length > 0) {
      for (const [relation, config] of Object.entries(options.include)) {
        if (relation === '_count') {
          // Handle count
          for (const item of results) {
            (item as any)._count = {};
            for (const countKey of Object.keys(config.select || {})) {
              const { count } = await supabase
                .from(countKey)
                .select('*', { count: 'exact', head: true })
                .eq(this.getForeignKey(table, countKey), (item as any).id);
              (item as any)._count[countKey] = count || 0;
            }
          }
        } else {
          // Handle relations - fetch related data
          const foreignKey = this.getForeignKey(table, relation);
          if (foreignKey) {
            for (const item of results) {
              let relationQuery = supabase
                .from(this.getRelatedTable(table, relation) || relation)
                .select('*')
                .eq(foreignKey, item.id);

              // Apply relation options
              if (config.orderBy) {
                const [key, direction] = Object.entries(config.orderBy)[0];
                relationQuery = relationQuery.order(key, { ascending: direction === 'asc' });
              }
              if (config.take) {
                relationQuery = relationQuery.limit(config.take);
              }
              if (config.where) {
                for (const [key, value] of Object.entries(config.where)) {
                  relationQuery = relationQuery.eq(key, value);
                }
              }

              const { data: relatedData } = await relationQuery;
              (item as any)[relation] = relatedData || [];
            }
          }
        }
      }
    }

    return results;
  }

  // Find first - overload for known table names
  async findFirst<T extends TableName>(
    table: T,
    options?: {
      where?: Partial<TableTypeMap[T]> | ((item: TableTypeMap[T]) => boolean);
      include?: Record<string, any>;
    }
  ): Promise<TableTypeMap[T] | null>;
  // Find first - fallback for unknown table names
  async findFirst<T extends Record<string, any>>(
    table: string,
    options?: {
      where?: Partial<T> | ((item: T) => boolean);
      include?: Record<string, any>;
    }
  ): Promise<T | null>;
  // Implementation
  async findFirst(
    table: TableName | string,
    options?: {
      where?: any;
      include?: Record<string, any>;
    }
  ): Promise<any> {
    const results = await this.findMany(table, { ...options, take: 1 });
    return results[0] || null;
  }

  // Find unique - overload for known table names
  async findUnique<T extends TableName>(
    table: T,
    options: { where: { [key: string]: any } }
  ): Promise<TableTypeMap[T] | null>;
  // Find unique - fallback for unknown table names
  async findUnique<T extends Record<string, any>>(
    table: string,
    options: { where: { [key: string]: any } }
  ): Promise<T | null>;
  // Implementation
  async findUnique(
    table: TableName | string,
    options: { where: { [key: string]: any } }
  ): Promise<any> {
    const [key, value] = Object.entries(options.where)[0];
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq(key, value)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      handleError(error);
    }

    return data;
  }

  // Create - overload for known table names
  async create<T extends TableName>(
    table: T,
    options: { data: Partial<TableTypeMap[T]> }
  ): Promise<TableTypeMap[T]>;
  // Create - fallback for unknown table names
  async create<T extends Record<string, any>>(
    table: string,
    options: { data: T }
  ): Promise<T & { id: string }>;
  // Implementation
  async create(
    table: TableName | string,
    options: { data: any }
  ): Promise<any> {
    const { data, error } = await supabase
      .from(table)
      .insert(options.data)
      .select()
      .single();

    if (error) {
      handleError(error);
    }

    return data;
  }

  // Update - overload for known table names
  async update<T extends TableName>(
    table: T,
    options: { where: { [key: string]: any }; data: Partial<TableTypeMap[T]> }
  ): Promise<TableTypeMap[T]>;
  // Update - fallback for unknown table names
  async update<T extends Record<string, any>>(
    table: string,
    options: { where: { [key: string]: any }; data: Partial<T> }
  ): Promise<T>;
  // Implementation
  async update(
    table: TableName | string,
    options: { where: { [key: string]: any }; data: any }
  ): Promise<any> {
    let query = supabase.from(table).update(options.data).select().single();

    for (const [key, value] of Object.entries(options.where)) {
      query = (query as any).eq(key, value);
    }

    const { data, error } = await query;

    if (error) {
      handleError(error);
    }

    return data;
  }

  // Update many
  async updateMany<T extends Record<string, any>>(
    table: string,
    options: { where: { [key: string]: any }; data: Partial<T> }
  ): Promise<{ count: number }> {
    let query = supabase.from(table).update(options.data).select();

    for (const [key, value] of Object.entries(options.where)) {
      query = query.eq(key, value);
    }

    const { data, error, count } = await query;

    if (error) {
      handleError(error);
    }

    return { count: count || (data?.length || 0) };
  }

  // Delete - overload for known table names
  async delete<T extends TableName>(
    table: T,
    options: { where: { [key: string]: any } }
  ): Promise<TableTypeMap[T]>;
  // Delete - fallback for unknown table names
  async delete<T extends Record<string, any>>(
    table: string,
    options: { where: { [key: string]: any } }
  ): Promise<T>;
  // Implementation
  async delete(
    table: TableName | string,
    options: { where: { [key: string]: any } }
  ): Promise<any> {
    let query = supabase.from(table).delete().select().single();

    for (const [key, value] of Object.entries(options.where)) {
      query = (query as any).eq(key, value);
    }

    const { data, error } = await query;

    if (error) {
      handleError(error);
    }

    return data;
  }

  // Delete many
  async deleteMany<T extends Record<string, any>>(
    table: string,
    options: { where: { [key: string]: any } }
  ): Promise<{ count: number }> {
    let query = supabase.from(table).delete().select();

    for (const [key, value] of Object.entries(options.where)) {
      query = query.eq(key, value);
    }

    const { data, error, count } = await query;

    if (error) {
      handleError(error);
    }

    return { count: count || (data?.length || 0) };
  }

  // Transaction support (Supabase doesn't have transactions in the same way, but we can batch)
  async $transaction<T>(queries: Promise<T>[]): Promise<T[]> {
    return Promise.all(queries);
  }

  // Helper to get foreign key relationships
  private getForeignKey(fromTable: string, toTable: string): string {
    const mappings: Record<string, Record<string, string>> = {
      refresh_tokens: { users: 'user_id' },
      websites: { users: 'user_id' },
      seo_metrics: { websites: 'website_id' },
      keywords: { websites: 'website_id' },
      keyword_history: { keywords: 'keyword_id' },
      backlinks: { websites: 'website_id' },
      competitors: { websites: 'website_id' },
      competitor_metrics: { competitors: 'competitor_id' },
      audit_results: { websites: 'website_id' },
      automations: { users: 'user_id' },
      automation_runs: { automations: 'automation_id' },
      reports: { users: 'user_id' },
      notifications: { users: 'user_id' },
    };

    // Try direct mapping first
    if (mappings[toTable]?.[fromTable]) {
      return mappings[toTable][fromTable];
    }
    
    // Fallback: try to infer from table names
    if (toTable.includes('_') && fromTable.includes('_')) {
      const fromTableSingular = fromTable.replace(/s$/, '');
      return `${fromTableSingular}_id`;
    }
    
    return 'id';
  }

  // Helper to get related table name
  private getRelatedTable(fromTable: string, relation: string): string | null {
    const mappings: Record<string, Record<string, string>> = {
      websites: {
        seoMetrics: 'seo_metrics',
        keywords: 'keywords',
        backlinks: 'backlinks',
      },
      keywords: {
        history: 'keyword_history',
        website: 'websites',
      },
      automations: {
        runs: 'automation_runs',
      },
      users: {
        websites: 'websites',
        automations: 'automations',
      },
    };

    return mappings[fromTable]?.[relation] || null;
  }
}

// Export singleton instance
const db = new Database();
export default db;
export { supabase };
