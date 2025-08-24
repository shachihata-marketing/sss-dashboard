import { NextRequest, NextResponse } from 'next/server'
import { uploadImage, validateImageFile, IMAGE_CONFIG } from '@/lib/image-upload'
import { createSupabaseAdminClient } from '@/lib/supabase'

// POST /api/admin/upload/image - Upload image to Supabase Storage
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const bucket = formData.get('bucket') as keyof typeof IMAGE_CONFIG.buckets
    const organizationId = formData.get('organizationId') as string
    const campaignId = formData.get('campaignId') as string | undefined
    const folder = formData.get('folder') as string | undefined
    const generateThumbnail = formData.get('generateThumbnail') === 'true'

    // Validate required fields
    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      )
    }

    if (!bucket) {
      return NextResponse.json(
        { success: false, error: 'Bucket not specified' },
        { status: 400 }
      )
    }

    if (!Object.keys(IMAGE_CONFIG.buckets).includes(bucket)) {
      return NextResponse.json(
        { success: false, error: 'Invalid bucket' },
        { status: 400 }
      )
    }

    if (!organizationId) {
      return NextResponse.json(
        { success: false, error: 'Organization ID required' },
        { status: 400 }
      )
    }

    // Validate file
    const fileValidation = validateImageFile(file)
    if (!fileValidation.valid) {
      return NextResponse.json(
        { success: false, error: fileValidation.error },
        { status: 400 }
      )
    }

    const supabase = createSupabaseAdminClient()

    // Verify organization exists
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', organizationId)
      .single()

    if (!organization) {
      return NextResponse.json(
        { success: false, error: 'Organization not found' },
        { status: 404 }
      )
    }

    // Verify campaign exists if specified
    if (campaignId) {
      const { data: campaign } = await supabase
        .from('campaigns')
        .select('id')
        .eq('id', campaignId)
        .eq('organization_id', organizationId)
        .single()

      if (!campaign) {
        return NextResponse.json(
          { success: false, error: 'Campaign not found or does not belong to organization' },
          { status: 404 }
        )
      }
    }

    // Upload image
    const result = await uploadImage({
      file,
      bucket,
      organizationId,
      campaignId,
      folder,
      generateThumbnail
    })

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      )
    }

    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'IMAGE_UPLOAD',
        entity: 'image',
        details: {
          organization_id: organizationId,
          campaign_id: campaignId,
          bucket,
          folder,
          filename: file.name,
          file_size: result.fileSize,
          dimensions: result.dimensions,
          path: result.path
        }
      }])

    return NextResponse.json({
      success: true,
      data: {
        url: result.publicUrl,
        path: result.path,
        fileSize: result.fileSize,
        dimensions: result.dimensions,
        thumbnailUrl: result.thumbnailUrl
      },
      message: 'Image uploaded successfully'
    })

  } catch (error) {
    console.error('Image upload API error:', error)
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/admin/upload/image - Get upload configuration
export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      maxSize: IMAGE_CONFIG.maxSize,
      maxSizeMB: IMAGE_CONFIG.maxSize / (1024 * 1024),
      allowedTypes: IMAGE_CONFIG.allowedTypes,
      allowedExtensions: IMAGE_CONFIG.allowedExtensions,
      buckets: Object.keys(IMAGE_CONFIG.buckets)
    }
  })
}