import { NextRequest, NextResponse } from 'next/server'
import { createApiRoute, ApiResponses } from '@/lib/api/handler'
import { CreateCampaignSchema, UpdateCampaignSchema, CampaignSchema } from '@/lib/types'
import { CampaignService } from '@/lib/services/campaign.service'
import { z } from 'zod'
import { calculatePagination, extractQueryOptions } from '@/lib/api/response'

const campaignService = new CampaignService()

// Query parameters schema for campaign listing
const CampaignQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  search: z.string().optional(),
  organization_id: z.string().uuid().optional(),
  status: z.enum(['draft', 'published']).optional()
})

export const { GET, POST } = createApiRoute({
  // GET /api/admin/campaigns - List campaigns with pagination and filtering
  async GET(request, context) {
    const queryOptions = extractQueryOptions(context.searchParams!, {
      allowedFilters: ['search', 'organization_id', 'status'],
      defaultLimit: 10,
      maxLimit: 50
    })

    try {
      const result = await campaignService.findMany({
        ...queryOptions,
        include: ['organization']
      })

      const { page = 1, limit = 10 } = queryOptions.pagination || {}
      const pagination = calculatePagination(result.total, page, limit)

      return {
        data: result.data,
        pagination
      }
    } catch (error) {
      throw error // Let the error handler deal with it
    }
  },

  // POST /api/admin/campaigns - Create new campaign
  async POST(request, context) {
    const campaignData = context.validatedData?.body

    try {
      const campaign = await campaignService.create(campaignData)
      
      return ApiResponses.created(campaign, 'Campaign created successfully')
    } catch (error) {
      throw error // Let the error handler deal with it
    }
  }
}, {
  middleware: 'admin',
  validation: {
    body: CreateCampaignSchema,
    query: CampaignQuerySchema
  },
  permissions: ['campaigns.read', 'campaigns.create']
})