import { SupabaseClient } from '@supabase/supabase-js'
import { AppError, DatabaseError } from '@/lib/errors/app-error'
import { BaseEntity } from '@/lib/types/enhanced'

/**
 * Enhanced Repository Pattern Implementation
 */

export interface Repository<T extends BaseEntity> {
  findById(id: string, options?: FindOptions): Promise<T | null>
  findMany(options?: FindManyOptions): Promise<PaginatedResult<T>>
  findOne(filters: FilterOptions): Promise<T | null>
  create(data: CreateData<T>): Promise<T>
  createMany(data: CreateData<T>[]): Promise<T[]>
  update(id: string, data: UpdateData<T>): Promise<T>
  updateMany(filters: FilterOptions, data: UpdateData<T>): Promise<T[]>
  delete(id: string): Promise<void>
  deleteMany(filters: FilterOptions): Promise<number>
  count(filters?: FilterOptions): Promise<number>
  exists(id: string): Promise<boolean>
  transaction<R>(callback: (trx: Transaction) => Promise<R>): Promise<R>
}

export interface FindOptions {
  select?: string[]
  include?: string[]
  cache?: boolean
  cacheTTL?: number
}

export interface FindManyOptions extends FindOptions {
  filters?: FilterOptions
  search?: SearchOptions
  sort?: SortOptions[]
  pagination?: PaginationOptions
}

export interface FilterOptions {
  [key: string]: any
}

export interface SearchOptions {
  query: string
  fields: string[]
  mode?: 'contains' | 'starts_with' | 'ends_with' | 'exact'
}

export interface SortOptions {
  field: string
  direction: 'asc' | 'desc'
}

export interface PaginationOptions {
  page?: number
  limit?: number
  offset?: number
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNext: boolean
  hasPrev: boolean
}

export interface PaginatedResult<T> {
  data: T[]
  meta: PaginationMeta
}

export type CreateData<T> = Omit<T, 'id' | 'created_at' | 'updated_at'>
export type UpdateData<T> = Partial<Omit<T, 'id' | 'created_at' | 'updated_at'>>

export interface Transaction {
  supabase: SupabaseClient
  commit(): Promise<void>
  rollback(): Promise<void>
}

export abstract class EnhancedBaseRepository<T extends BaseEntity> implements Repository<T> {
  protected cache = new Map<string, { data: any; expires: number }>()
  protected defaultCacheTTL = 5 * 60 * 1000 // 5 minutes

  constructor(
    protected supabase: SupabaseClient,
    protected tableName: string,
    protected includes: Record<string, string> = {}
  ) {}

  async findById(id: string, options: FindOptions = {}): Promise<T | null> {
    try {
      // Check cache first
      if (options.cache) {
        const cached = this.getFromCache(`${this.tableName}:${id}`)
        if (cached) return cached
      }

      let query = this.supabase
        .from(this.tableName)
        .select(this.buildSelect(options.select, options.include))
        .eq('id', id)
        .single()

      const { data, error } = await query

      if (error) {
        if (error.code === 'PGRST116') return null
        throw new DatabaseError(`Failed to find ${this.tableName} by ID: ${error.message}`)
      }

      const result = data as T

      // Cache the result
      if (options.cache) {
        this.setCache(`${this.tableName}:${id}`, result, options.cacheTTL)
      }

      return result
    } catch (error) {
      this.handleError(error, 'findById', { id })
      return null
    }
  }

  async findMany(options: FindManyOptions = {}): Promise<PaginatedResult<T>> {
    try {
      const cacheKey = this.buildCacheKey('findMany', options)
      
      // Check cache
      if (options.cache) {
        const cached = this.getFromCache(cacheKey)
        if (cached) return cached
      }

      let query = this.supabase
        .from(this.tableName)
        .select(this.buildSelect(options.select, options.include), { count: 'exact' })

      // Apply filters
      query = this.applyFilters(query, options.filters)

      // Apply search
      query = this.applySearch(query, options.search)

      // Apply sorting
      query = this.applySorting(query, options.sort)

      // Apply pagination
      const { query: paginatedQuery, pagination } = this.applyPagination(query, options.pagination)

      const { data, error, count } = await paginatedQuery

      if (error) {
        throw new DatabaseError(`Failed to find ${this.tableName}: ${error.message}`)
      }

      const result: PaginatedResult<T> = {
        data: data as T[],
        meta: {
          total: count || 0,
          page: pagination.page,
          limit: pagination.limit,
          totalPages: Math.ceil((count || 0) / pagination.limit),
          hasNext: pagination.page * pagination.limit < (count || 0),
          hasPrev: pagination.page > 1
        }
      }

      // Cache the result
      if (options.cache) {
        this.setCache(cacheKey, result, options.cacheTTL)
      }

      return result
    } catch (error) {
      this.handleError(error, 'findMany', { options })
      return { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0, hasNext: false, hasPrev: false } }
    }
  }

  async findOne(filters: FilterOptions): Promise<T | null> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select('*')
        .limit(1)

      query = this.applyFilters(query, filters)

      const { data, error } = await query

      if (error) {
        throw new DatabaseError(`Failed to find ${this.tableName}: ${error.message}`)
      }

      return data?.[0] as T || null
    } catch (error) {
      this.handleError(error, 'findOne', { filters })
      return null
    }
  }

  async create(data: CreateData<T>): Promise<T> {
    try {
      // Validate data before creation
      await this.validateCreate(data)

      const { data: result, error } = await this.supabase
        .from(this.tableName)
        .insert(data)
        .select()
        .single()

      if (error) {
        throw new DatabaseError(`Failed to create ${this.tableName}: ${error.message}`)
      }

      const entity = result as T

      // Clear relevant cache entries
      this.clearCachePattern(`${this.tableName}:`)

      // Trigger post-create hooks
      await this.afterCreate(entity)

      return entity
    } catch (error) {
      this.handleError(error, 'create', { data })
      throw error
    }
  }

  async createMany(data: CreateData<T>[]): Promise<T[]> {
    try {
      // Validate all data
      for (const item of data) {
        await this.validateCreate(item)
      }

      const { data: result, error } = await this.supabase
        .from(this.tableName)
        .insert(data)
        .select()

      if (error) {
        throw new DatabaseError(`Failed to create multiple ${this.tableName}: ${error.message}`)
      }

      const entities = result as T[]

      // Clear cache
      this.clearCachePattern(`${this.tableName}:`)

      // Trigger post-create hooks
      for (const entity of entities) {
        await this.afterCreate(entity)
      }

      return entities
    } catch (error) {
      this.handleError(error, 'createMany', { count: data.length })
      throw error
    }
  }

  async update(id: string, data: UpdateData<T>): Promise<T> {
    try {
      // Validate data before update
      await this.validateUpdate(id, data)

      const { data: result, error } = await this.supabase
        .from(this.tableName)
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error) {
        throw new DatabaseError(`Failed to update ${this.tableName}: ${error.message}`)
      }

      const entity = result as T

      // Clear cache
      this.clearCache(`${this.tableName}:${id}`)
      this.clearCachePattern(`${this.tableName}:`)

      // Trigger post-update hooks
      await this.afterUpdate(entity)

      return entity
    } catch (error) {
      this.handleError(error, 'update', { id, data })
      throw error
    }
  }

  async updateMany(filters: FilterOptions, data: UpdateData<T>): Promise<T[]> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .update({ ...data, updated_at: new Date().toISOString() })
        .select()

      query = this.applyFilters(query, filters)

      const { data: result, error } = await query

      if (error) {
        throw new DatabaseError(`Failed to update multiple ${this.tableName}: ${error.message}`)
      }

      const entities = result as T[]

      // Clear cache
      this.clearCachePattern(`${this.tableName}:`)

      // Trigger post-update hooks
      for (const entity of entities) {
        await this.afterUpdate(entity)
      }

      return entities
    } catch (error) {
      this.handleError(error, 'updateMany', { filters, data })
      throw error
    }
  }

  async delete(id: string): Promise<void> {
    try {
      // Validate before deletion
      await this.validateDelete(id)

      const { error } = await this.supabase
        .from(this.tableName)
        .delete()
        .eq('id', id)

      if (error) {
        throw new DatabaseError(`Failed to delete ${this.tableName}: ${error.message}`)
      }

      // Clear cache
      this.clearCache(`${this.tableName}:${id}`)
      this.clearCachePattern(`${this.tableName}:`)

      // Trigger post-delete hooks
      await this.afterDelete(id)
    } catch (error) {
      this.handleError(error, 'delete', { id })
      throw error
    }
  }

  async deleteMany(filters: FilterOptions): Promise<number> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .delete()

      query = this.applyFilters(query, filters)

      const { data, error } = await query

      if (error) {
        throw new DatabaseError(`Failed to delete multiple ${this.tableName}: ${error.message}`)
      }

      const deletedCount = Array.isArray(data) ? data.length : 0

      // Clear cache
      this.clearCachePattern(`${this.tableName}:`)

      return deletedCount
    } catch (error) {
      this.handleError(error, 'deleteMany', { filters })
      throw error
    }
  }

  async count(filters?: FilterOptions): Promise<number> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select('*', { count: 'exact', head: true })

      if (filters) {
        query = this.applyFilters(query, filters)
      }

      const { count, error } = await query

      if (error) {
        throw new DatabaseError(`Failed to count ${this.tableName}: ${error.message}`)
      }

      return count || 0
    } catch (error) {
      this.handleError(error, 'count', { filters })
      return 0
    }
  }

  async exists(id: string): Promise<boolean> {
    try {
      const count = await this.count({ id })
      return count > 0
    } catch (error) {
      this.handleError(error, 'exists', { id })
      return false
    }
  }

  async transaction<R>(callback: (trx: Transaction) => Promise<R>): Promise<R> {
    // Supabase doesn't have built-in transactions, so we'll implement a basic version
    // In a real implementation, you might use a different approach
    const transaction: Transaction = {
      supabase: this.supabase,
      async commit() {
        // Implementation depends on your transaction strategy
      },
      async rollback() {
        // Implementation depends on your transaction strategy
      }
    }

    return await callback(transaction)
  }

  // Helper methods
  protected buildSelect(select?: string[], include?: string[]): string {
    let selectClause = select?.join(',') || '*'
    
    if (include) {
      const includeClause = include
        .map(inc => this.includes[inc] || inc)
        .join(',')
      
      if (includeClause) {
        selectClause = selectClause === '*' ? includeClause : `${selectClause},${includeClause}`
      }
    }
    
    return selectClause
  }

  protected applyFilters(query: any, filters?: FilterOptions): any {
    if (!filters) return query

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          query = query.in(key, value)
        } else if (typeof value === 'object' && value.operator) {
          // Support for complex filters like { field: { operator: 'gte', value: 10 } }
          query = query[value.operator](key, value.value)
        } else {
          query = query.eq(key, value)
        }
      }
    })

    return query
  }

  protected applySearch(query: any, search?: SearchOptions): any {
    if (!search || !search.query) return query

    const searchPattern = search.mode === 'exact' 
      ? search.query
      : `%${search.query}%`

    if (search.fields.length === 1) {
      return query.ilike(search.fields[0], searchPattern)
    } else {
      const searchQueries = search.fields.map(field => `${field}.ilike.${searchPattern}`)
      return query.or(searchQueries.join(','))
    }
  }

  protected applySorting(query: any, sort?: SortOptions[]): any {
    if (!sort || sort.length === 0) {
      return query.order('created_at', { ascending: false })
    }

    sort.forEach(({ field, direction }) => {
      query = query.order(field, { ascending: direction === 'asc' })
    })

    return query
  }

  protected applyPagination(query: any, pagination?: PaginationOptions) {
    const page = pagination?.page || 1
    const limit = pagination?.limit || 20
    const offset = pagination?.offset || (page - 1) * limit

    return {
      query: query.range(offset, offset + limit - 1),
      pagination: { page, limit, offset }
    }
  }

  // Cache methods
  protected getFromCache(key: string): any {
    const entry = this.cache.get(key)
    if (entry && entry.expires > Date.now()) {
      return entry.data
    }
    this.cache.delete(key)
    return null
  }

  protected setCache(key: string, data: any, ttl?: number): void {
    const expires = Date.now() + (ttl || this.defaultCacheTTL)
    this.cache.set(key, { data, expires })
  }

  protected clearCache(key: string): void {
    this.cache.delete(key)
  }

  protected clearCachePattern(pattern: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(pattern)) {
        this.cache.delete(key)
      }
    }
  }

  protected buildCacheKey(operation: string, options: any): string {
    return `${this.tableName}:${operation}:${JSON.stringify(options)}`
  }

  // Validation hooks (to be implemented by subclasses)
  protected async validateCreate(data: CreateData<T>): Promise<void> {
    // Override in subclasses
  }

  protected async validateUpdate(id: string, data: UpdateData<T>): Promise<void> {
    // Override in subclasses
  }

  protected async validateDelete(id: string): Promise<void> {
    // Override in subclasses
  }

  // Lifecycle hooks (to be implemented by subclasses)
  protected async afterCreate(entity: T): Promise<void> {
    // Override in subclasses
  }

  protected async afterUpdate(entity: T): Promise<void> {
    // Override in subclasses
  }

  protected async afterDelete(id: string): Promise<void> {
    // Override in subclasses
  }

  // Error handling
  protected handleError(error: unknown, operation: string, context: any): void {
    if (error instanceof AppError) {
      throw error
    }
    
    console.error(`Repository error in ${this.tableName}.${operation}:`, error, context)
    
    if (error instanceof Error) {
      throw new DatabaseError(
        `${operation} operation failed: ${error.message}`,
        { 
          resource: this.tableName,
          action: operation,
          metadata: context
        }
      )
    }
    
    throw new DatabaseError(
      `Unexpected error in ${operation}`,
      { 
        resource: this.tableName,
        action: operation,
        metadata: context
      }
    )
  }
}