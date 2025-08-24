import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { z } from 'zod'

// Request schema for roulette spin
const RouletteSpinRequestSchema = z.object({
  anon_id: z.string().optional(),
  user_id: z.string().uuid().optional(),
}).refine(data => data.anon_id || data.user_id, {
  message: "Either anon_id or user_id must be provided"
})

// POST /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/spin - Spin roulette
export async function POST(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const body = await request.json()
    
    // Validate request body
    const validationResult = RouletteSpinRequestSchema.safeParse(body)
    if (!validationResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid spin request',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { anon_id, user_id } = validationResult.data
    const supabase = createSupabaseAdminClient()

    // Verify roulette set exists and belongs to campaign
    const { data: rouletteSet, error: setError } = await supabase
      .from('roulette_sets')
      .select(`
        *,
        campaigns!inner (
          id,
          organization_id,
          status,
          title
        )
      `)
      .eq('id', params.setId)
      .eq('campaigns.id', params.campaignId)
      .single()

    if (setError || !rouletteSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }

    if (rouletteSet.campaigns.status !== 'published') {
      return NextResponse.json(
        { success: false, error: 'Campaign is not published' },
        { status: 400 }
      )
    }

    // Check user spin limits if configured
    if (rouletteSet.spins_per_user !== null) {
      const whereClause = user_id ? { user_id } : { anon_id }
      
      const { count: userSpinCount } = await supabase
        .from('roulette_spins')
        .select('id', { count: 'exact' })
        .eq('set_id', params.setId)
        .match(whereClause)

      if (userSpinCount && userSpinCount >= rouletteSet.spins_per_user) {
        return NextResponse.json(
          { 
            success: false, 
            error: `Spin limit reached (${rouletteSet.spins_per_user} spins per user)` 
          },
          { status: 400 }
        )
      }
    }

    // Get available items for weighted selection preview
    const { data: availableItems } = await supabase
      .from('roulette_items')
      .select(`
        id,
        title,
        weight,
        inventory,
        coupons (
          id,
          title,
          type
        )
      `)
      .eq('set_id', params.setId)
      .or('inventory.is.null,inventory.gt.0')

    if (!availableItems || availableItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No available items in roulette' },
        { status: 400 }
      )
    }

    // Execute the spin using stored procedure
    const { data: spinResult, error: spinError } = await supabase.rpc(
      'execute_roulette_spin',
      {
        p_set_id: params.setId,
        p_anon_id: anon_id,
        p_user_id: user_id
      }
    )

    if (spinError) {
      console.error('Roulette spin error:', spinError)
      return NextResponse.json(
        { success: false, error: 'Failed to execute spin' },
        { status: 500 }
      )
    }

    if (!spinResult || spinResult.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Spin execution failed' },
        { status: 500 }
      )
    }

    const { spin_id, won_item_id } = spinResult[0]

    // Get detailed information about the won item
    const { data: wonItem } = await supabase
      .from('roulette_items')
      .select(`
        *,
        coupons (
          id,
          title,
          type,
          description,
          image,
          valid_from,
          valid_until
        )
      `)
      .eq('id', won_item_id)
      .single()

    // Calculate win probability for the item
    const totalWeight = availableItems.reduce((sum, item) => sum + item.weight, 0)
    const itemWeight = availableItems.find(item => item.id === won_item_id)?.weight || 0
    const winProbability = totalWeight > 0 ? ((itemWeight / totalWeight) * 100).toFixed(1) : '0'

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ROULETTE_SPIN',
        entity: 'roulette_set',
        entity_id: params.setId,
        details: {
          campaign_id: params.campaignId,
          organization_id: rouletteSet.campaigns.organization_id,
          spin_id,
          won_item_id,
          anon_id,
          user_id,
          win_probability: parseFloat(winProbability),
          available_items_count: availableItems.length
        }
      }])

    return NextResponse.json({
      success: true,
      data: {
        spin_id,
        won_item: {
          id: wonItem.id,
          title: wonItem.title,
          image: wonItem.image,
          weight: wonItem.weight,
          inventory: wonItem.inventory,
          coupon: wonItem.coupons,
          win_probability: parseFloat(winProbability)
        },
        roulette_set: {
          id: rouletteSet.id,
          title: rouletteSet.title,
          remaining_spins: rouletteSet.spins_per_user ? 
            Math.max(0, rouletteSet.spins_per_user - ((await supabase
              .from('roulette_spins')
              .select('id', { count: 'exact' })
              .eq('set_id', params.setId)
              .match(user_id ? { user_id } : { anon_id })).count || 0)) : 
            null
        },
        campaign: {
          id: rouletteSet.campaigns.id,
          title: rouletteSet.campaigns.title
        }
      },
      message: 'Roulette spin executed successfully'
    })

  } catch (error) {
    console.error('Roulette spin error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/admin/campaigns/[campaignId]/roulette-sets/[setId]/spin - Get spin history
export async function GET(
  request: NextRequest,
  { params }: { params: { campaignId: string; setId: string } }
) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10')))
    const anonId = searchParams.get('anon_id')
    const userId = searchParams.get('user_id')
    
    const offset = (page - 1) * limit
    const supabase = createSupabaseAdminClient()

    // Verify roulette set exists and belongs to campaign
    const { data: rouletteSet } = await supabase
      .from('roulette_sets')
      .select('id, title')
      .eq('id', params.setId)
      .eq('campaign_id', params.campaignId)
      .single()

    if (!rouletteSet) {
      return NextResponse.json(
        { success: false, error: 'Roulette set not found' },
        { status: 404 }
      )
    }

    let query = supabase
      .from('roulette_spins')
      .select(`
        *,
        roulette_items (
          id,
          title,
          image,
          weight,
          coupons (
            id,
            title,
            type
          )
        )
      `, { count: 'exact' })
      .eq('set_id', params.setId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Apply user filter if provided
    if (userId) {
      query = query.eq('user_id', userId)
    } else if (anonId) {
      query = query.eq('anon_id', anonId)
    }

    const { data: spins, error, count } = await query

    if (error) {
      console.error('Error fetching spin history:', error)
      return NextResponse.json(
        { success: false, error: 'Failed to fetch spin history' },
        { status: 500 }
      )
    }

    // Calculate pagination info
    const totalPages = Math.ceil((count || 0) / limit)
    const hasNext = page < totalPages
    const hasPrev = page > 1

    return NextResponse.json({
      success: true,
      data: spins || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages,
        hasNext,
        hasPrev
      }
    })

  } catch (error) {
    console.error('Spin history GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}