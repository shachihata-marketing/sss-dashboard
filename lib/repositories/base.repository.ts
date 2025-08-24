import { SupabaseClient } from '@supabase/supabase-js';
import { AppError, DatabaseError } from '../errors';
import { Logger } from '../logger';

export interface BaseEntity {
  id: string;
  created_at: Date;
  updated_at: Date;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface SortOptions {
  field: string;
  direction: 'asc' | 'desc';
}

export interface FilterOptions {
  [key: string]: unknown;
}

export interface QueryOptions {
  pagination?: PaginationOptions;
  sort?: SortOptions;
  filters?: FilterOptions;
  select?: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export abstract class BaseRepository<T extends BaseEntity> {
  protected logger: Logger;

  constructor(
    protected supabase: SupabaseClient,
    protected tableName: string,
    loggerSource?: string
  ) {
    this.logger = new Logger(loggerSource || `${tableName}Repository`);
  }

  /**
   * Find entity by ID
   */
  async findById(id: string, select?: string): Promise<T | null> {
    try {
      this.logger.debug(`Finding ${this.tableName} by ID`, { 
        action: 'findById', 
        resource: this.tableName, 
        metadata: { id } 
      });

      let query = this.supabase
        .from(this.tableName)
        .select(select || '*')
        .eq('id', id)
        .single();

      const { data, error } = await query;

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows returned
          return null;
        }
        throw new DatabaseError(`Failed to find ${this.tableName} by ID: ${error.message}`, {
          resource: this.tableName,
          action: 'findById',
          metadata: { id, error: error.code }
        });
      }

      return data as T;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error finding ${this.tableName} by ID`, {
        resource: this.tableName,
        action: 'findById',
        metadata: { id }
      });
    }
  }

  /**
   * Find multiple entities with optional filtering, sorting, and pagination
   */
  async findMany(options: QueryOptions = {}): Promise<PaginatedResult<T>> {
    try {
      this.logger.debug(`Finding multiple ${this.tableName}`, {
        action: 'findMany',
        resource: this.tableName,
        metadata: { options }
      });

      let query = this.supabase
        .from(this.tableName)
        .select(options.select || '*', { count: 'exact' });

      // Apply filters
      if (options.filters) {
        Object.entries(options.filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      // Apply sorting
      if (options.sort) {
        query = query.order(options.sort.field, { ascending: options.sort.direction === 'asc' });
      }

      // Apply pagination
      const page = options.pagination?.page || 1;
      const limit = options.pagination?.limit || 20;
      const offset = options.pagination?.offset || (page - 1) * limit;

      query = query.range(offset, offset + limit - 1);

      const { data, error, count } = await query;

      if (error) {
        throw new DatabaseError(`Failed to find ${this.tableName}: ${error.message}`, {
          resource: this.tableName,
          action: 'findMany',
          metadata: { options, error: error.code }
        });
      }

      const total = count || 0;
      const totalPages = Math.ceil(total / limit);

      return {
        data: data as T[],
        meta: {
          total,
          page,
          limit,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error finding ${this.tableName}`, {
        resource: this.tableName,
        action: 'findMany',
        metadata: { options }
      });
    }
  }

  /**
   * Create new entity
   */
  async create(data: Omit<T, 'id' | 'created_at' | 'updated_at'>): Promise<T> {
    try {
      this.logger.debug(`Creating ${this.tableName}`, {
        action: 'create',
        resource: this.tableName,
        metadata: { dataKeys: Object.keys(data) }
      });

      const { data: result, error } = await this.supabase
        .from(this.tableName)
        .insert(data)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to create ${this.tableName}: ${error.message}`, {
          resource: this.tableName,
          action: 'create',
          metadata: { error: error.code }
        });
      }

      this.logger.info(`Created ${this.tableName}`, {
        action: 'create',
        resource: this.tableName,
        metadata: { id: result.id }
      });

      return result as T;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error creating ${this.tableName}`, {
        resource: this.tableName,
        action: 'create'
      });
    }
  }

  /**
   * Update entity by ID
   */
  async update(id: string, data: Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>): Promise<T> {
    try {
      this.logger.debug(`Updating ${this.tableName}`, {
        action: 'update',
        resource: this.tableName,
        metadata: { id, dataKeys: Object.keys(data) }
      });

      const { data: result, error } = await this.supabase
        .from(this.tableName)
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to update ${this.tableName}: ${error.message}`, {
          resource: this.tableName,
          action: 'update',
          metadata: { id, error: error.code }
        });
      }

      this.logger.info(`Updated ${this.tableName}`, {
        action: 'update',
        resource: this.tableName,
        metadata: { id }
      });

      return result as T;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error updating ${this.tableName}`, {
        resource: this.tableName,
        action: 'update',
        metadata: { id }
      });
    }
  }

  /**
   * Delete entity by ID
   */
  async delete(id: string): Promise<void> {
    try {
      this.logger.debug(`Deleting ${this.tableName}`, {
        action: 'delete',
        resource: this.tableName,
        metadata: { id }
      });

      const { error } = await this.supabase
        .from(this.tableName)
        .delete()
        .eq('id', id);

      if (error) {
        throw new DatabaseError(`Failed to delete ${this.tableName}: ${error.message}`, {
          resource: this.tableName,
          action: 'delete',
          metadata: { id, error: error.code }
        });
      }

      this.logger.info(`Deleted ${this.tableName}`, {
        action: 'delete',
        resource: this.tableName,
        metadata: { id }
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error deleting ${this.tableName}`, {
        resource: this.tableName,
        action: 'delete',
        metadata: { id }
      });
    }
  }

  /**
   * Check if entity exists by ID
   */
  async exists(id: string): Promise<boolean> {
    try {
      const { count, error } = await this.supabase
        .from(this.tableName)
        .select('id', { count: 'exact', head: true })
        .eq('id', id);

      if (error) {
        throw new DatabaseError(`Failed to check ${this.tableName} existence: ${error.message}`, {
          resource: this.tableName,
          action: 'exists',
          metadata: { id, error: error.code }
        });
      }

      return (count || 0) > 0;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error checking ${this.tableName} existence`, {
        resource: this.tableName,
        action: 'exists',
        metadata: { id }
      });
    }
  }

  /**
   * Count entities with optional filters
   */
  async count(filters?: FilterOptions): Promise<number> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select('*', { count: 'exact', head: true });

      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      const { count, error } = await query;

      if (error) {
        throw new DatabaseError(`Failed to count ${this.tableName}: ${error.message}`, {
          resource: this.tableName,
          action: 'count',
          metadata: { filters, error: error.code }
        });
      }

      return count || 0;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new DatabaseError(`Unexpected error counting ${this.tableName}`, {
        resource: this.tableName,
        action: 'count',
        metadata: { filters }
      });
    }
  }
}