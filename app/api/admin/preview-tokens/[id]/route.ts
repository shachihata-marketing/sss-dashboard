import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'
import { revokePreviewToken } from '@/lib/preview-tokens'

// DELETE /api/admin/preview-tokens/[id] - Revoke preview token
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Token ID required' },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Get token details for audit log
    const { data: token, error: fetchError } = await supabase
      .from('preview_links')
      .select('*')
      .eq('id', id)
      .single()

    if (fetchError || !token) {
      return NextResponse.json(
        { success: false, error: 'Preview token not found' },
        { status: 404 }
      )
    }

    // Revoke token
    const revoked = await revokePreviewToken(id, token.organization_id)

    if (!revoked) {
      return NextResponse.json(
        { success: false, error: 'Failed to revoke preview token' },
        { status: 500 }
      )
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'PREVIEW_TOKEN_REVOKE',
        entity: token.type,
        entity_id: token.resource_id,
        details: {
          token_id: id,
          revoked_at: new Date().toISOString()
        }
      }])

    return NextResponse.json({
      success: true,
      message: 'Preview token revoked successfully'
    })

  } catch (error) {
    console.error('Preview token revocation error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/admin/preview-tokens/[id] - Get preview token details
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Token ID required' },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    const { data: token, error } = await supabase
      .from('preview_links')
      .select(`
        *,
        campaigns (
          title,
          slug,
          status
        ),
        pages (
          title,
          slug,
          status
        )
      `)
      .eq('id', id)
      .single()

    if (error || !token) {
      return NextResponse.json(
        { success: false, error: 'Preview token not found' },
        { status: 404 }
      )
    }

    // Check if expired
    const now = new Date()
    const expiresAt = new Date(token.expire_at)
    const isExpired = now > expiresAt

    // Get resource info
    let resourceInfo = null
    if (token.type === 'campaign' && token.campaigns) {
      resourceInfo = token.campaigns
    } else if (token.type === 'page' && token.pages) {
      resourceInfo = token.pages
    }

    const tokenDetails = {
      id: token.id,
      token: token.token,
      type: token.type,
      resource_id: token.resource_id,
      organization_id: token.organization_id,
      created_by: token.created_by,
      expires_at: token.expire_at,
      created_at: token.created_at,
      metadata: token.metadata,
      is_expired: isExpired,
      resource_info: resourceInfo,
      time_remaining: isExpired ? 0 : Math.max(0, expiresAt.getTime() - now.getTime())
    }

    return NextResponse.json({
      success: true,
      data: tokenDetails
    })

  } catch (error) {
    console.error('Preview token GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}