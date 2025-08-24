import { SupabaseClient } from '@supabase/supabase-js';
import { BaseRepository, QueryOptions } from './base.repository';
import { Organization, CreateOrganization, UpdateOrganization, OrganizationBrand, OrganizationOptions } from '../types';
import { OrganizationNotFoundError, BusinessLogicError } from '../errors';

export interface OrganizationEntity extends Organization {
  id: string;
  created_at: Date;
  updated_at?: Date;
}

export interface OrganizationFilters {
  subdomain?: string;
  name?: string;
}

export interface OrganizationQueryOptions extends QueryOptions {
  filters?: OrganizationFilters;
  includeCampaigns?: boolean;
  includeContacts?: boolean;
}

export class OrganizationRepository extends BaseRepository<OrganizationEntity> {
  constructor(supabase: SupabaseClient) {
    super(supabase, 'organizations', 'OrganizationRepository');
  }

  /**
   * Find organization by subdomain
   */
  async findBySubdomain(subdomain: string): Promise<OrganizationEntity | null> {
    try {
      this.logger.debug('Finding organization by subdomain', {
        action: 'findBySubdomain',
        resource: 'organizations',
        metadata: { subdomain }
      });

      const { data, error } = await this.supabase
        .from(this.tableName)
        .select('*')
        .eq('subdomain', subdomain)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return data as OrganizationEntity;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findBySubdomain',
        resource: 'organizations',
        metadata: { subdomain }
      });
      throw error;
    }
  }

  /**
   * Find organizations with related data
   */
  async findManyWithRelations(options: OrganizationQueryOptions = {}): Promise<{
    data: (OrganizationEntity & {
      campaigns?: any[];
      contacts?: any[];
    })[];
    meta: any;
  }> {
    try {
      let selectQuery = '*';
      
      if (options.includeCampaigns) {
        selectQuery += ', campaigns(*)';
      }
      
      if (options.includeContacts) {
        selectQuery += ', org_contacts(*)';
      }

      const result = await this.findMany({
        ...options,
        select: selectQuery,
      });

      return result;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'findManyWithRelations',
        resource: 'organizations',
        metadata: { options }
      });
      throw error;
    }
  }

  /**
   * Create organization with subdomain uniqueness validation
   */
  async create(data: CreateOrganization): Promise<OrganizationEntity> {
    // Check subdomain uniqueness
    const existing = await this.findBySubdomain(data.subdomain);
    if (existing) {
      throw new BusinessLogicError(
        `Organization with subdomain '${data.subdomain}' already exists`,
        {
          resource: 'organizations',
          action: 'create',
          metadata: { subdomain: data.subdomain }
        }
      );
    }

    // Validate subdomain format
    if (!this.isValidSubdomain(data.subdomain)) {
      throw new BusinessLogicError(
        'Invalid subdomain format. Must contain only lowercase letters, numbers, and hyphens',
        {
          resource: 'organizations',
          action: 'create',
          metadata: { subdomain: data.subdomain }
        }
      );
    }

    return super.create(data);
  }

  /**
   * Update organization with subdomain validation
   */
  async update(id: string, data: UpdateOrganization): Promise<OrganizationEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new OrganizationNotFoundError(`Organization with ID ${id} not found`);
    }

    // Check subdomain uniqueness if changing subdomain
    if (data.subdomain && data.subdomain !== existing.subdomain) {
      const subdomainExists = await this.findBySubdomain(data.subdomain);
      if (subdomainExists) {
        throw new BusinessLogicError(
          `Organization with subdomain '${data.subdomain}' already exists`,
          {
            resource: 'organizations',
            action: 'update',
            metadata: { subdomain: data.subdomain }
          }
        );
      }

      // Validate subdomain format
      if (!this.isValidSubdomain(data.subdomain)) {
        throw new BusinessLogicError(
          'Invalid subdomain format. Must contain only lowercase letters, numbers, and hyphens',
          {
            resource: 'organizations',
            action: 'update',
            metadata: { subdomain: data.subdomain }
          }
        );
      }
    }

    return super.update(id, data);
  }

  /**
   * Update organization brand settings
   */
  async updateBrand(id: string, brand: Partial<OrganizationBrand>): Promise<OrganizationEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new OrganizationNotFoundError(`Organization with ID ${id} not found`);
    }

    const updatedBrand = {
      ...existing.brand,
      ...brand,
      colors: {
        ...existing.brand?.colors,
        ...brand.colors,
      },
    };

    return this.update(id, { brand: updatedBrand });
  }

  /**
   * Update organization options
   */
  async updateOptions(id: string, options: Partial<OrganizationOptions>): Promise<OrganizationEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new OrganizationNotFoundError(`Organization with ID ${id} not found`);
    }

    const updatedOptions = {
      ...existing.options,
      ...options,
    };

    return this.update(id, { options: updatedOptions });
  }

  /**
   * Get organization statistics
   */
  async getStatistics(id: string): Promise<{
    campaignsCount: number;
    publishedCampaignsCount: number;
    draftCampaignsCount: number;
    contactsCount: number;
  }> {
    try {
      const [campaigns, publishedCampaigns, contacts] = await Promise.all([
        this.supabase
          .from('campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', id),
        this.supabase
          .from('campaigns')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', id)
          .eq('status', 'published'),
        this.supabase
          .from('org_contacts')
          .select('id', { count: 'exact', head: true })
          .eq('organization_id', id),
      ]);

      if (campaigns.error || publishedCampaigns.error || contacts.error) {
        throw new Error('Failed to fetch organization statistics');
      }

      const totalCampaigns = campaigns.count || 0;
      const publishedCount = publishedCampaigns.count || 0;

      return {
        campaignsCount: totalCampaigns,
        publishedCampaignsCount: publishedCount,
        draftCampaignsCount: totalCampaigns - publishedCount,
        contactsCount: contacts.count || 0,
      };
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'getStatistics',
        resource: 'organizations',
        metadata: { id }
      });
      throw error;
    }
  }

  /**
   * Check if subdomain is available
   */
  async isSubdomainAvailable(subdomain: string, excludeId?: string): Promise<boolean> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select('id', { count: 'exact', head: true })
        .eq('subdomain', subdomain);

      if (excludeId) {
        query = query.neq('id', excludeId);
      }

      const { count, error } = await query;

      if (error) {
        throw error;
      }

      return (count || 0) === 0;
    } catch (error) {
      this.logger.error(error as Error, {
        action: 'isSubdomainAvailable',
        resource: 'organizations',
        metadata: { subdomain, excludeId }
      });
      throw error;
    }
  }

  /**
   * Get organizations by name search
   */
  async searchByName(
    searchTerm: string, 
    options: Omit<OrganizationQueryOptions, 'filters'> = {}
  ): Promise<{ data: OrganizationEntity[]; meta: any }> {
    try {
      let query = this.supabase
        .from(this.tableName)
        .select(options.select || '*', { count: 'exact' })
        .ilike('name', `%${searchTerm}%`);

      // Apply sorting
      if (options.sort) {
        query = query.order(options.sort.field, { ascending: options.sort.direction === 'asc' });
      } else {
        // Default sort by name
        query = query.order('name', { ascending: true });
      }

      // Apply pagination
      const page = options.pagination?.page || 1;
      const limit = options.pagination?.limit || 20;
      const offset = (page - 1) * limit;

      query = query.range(offset, offset + limit - 1);

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      const total = count || 0;
      const totalPages = Math.ceil(total / limit);

      return {
        data: data as OrganizationEntity[],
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
      this.logger.error(error as Error, {
        action: 'searchByName',
        resource: 'organizations',
        metadata: { searchTerm }
      });
      throw error;
    }
  }

  /**
   * Validate subdomain format
   */
  private isValidSubdomain(subdomain: string): boolean {
    // Must be lowercase, alphanumeric with hyphens, 3-63 characters
    const subdomainRegex = /^[a-z0-9-]{3,63}$/;
    
    // Cannot start or end with hyphen
    if (subdomain.startsWith('-') || subdomain.endsWith('-')) {
      return false;
    }
    
    // Cannot have consecutive hyphens
    if (subdomain.includes('--')) {
      return false;
    }
    
    return subdomainRegex.test(subdomain);
  }

  /**
   * Get reserved subdomains that cannot be used
   */
  getReservedSubdomains(): string[] {
    return [
      'admin',
      'api',
      'app',
      'blog',
      'cdn',
      'dashboard',
      'dev',
      'help',
      'mail',
      'preview',
      'staging',
      'support',
      'test',
      'www',
      'status',
      'docs',
      'billing',
      'legal',
      'privacy',
      'terms',
      'security',
    ];
  }

  /**
   * Check if subdomain is reserved
   */
  isSubdomainReserved(subdomain: string): boolean {
    return this.getReservedSubdomains().includes(subdomain.toLowerCase());
  }
}