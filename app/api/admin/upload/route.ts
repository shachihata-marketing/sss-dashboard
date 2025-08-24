import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase'

// Allowed file types for uploads
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/webp',
  'image/gif'
]

// Maximum file size (5MB)
const MAX_FILE_SIZE = 5 * 1024 * 1024

// Generate a unique filename
function generateFileName(originalName: string, organizationId: string, type: 'hero' | 'asset' | 'checkpoint' = 'asset'): string {
  const timestamp = Date.now()
  const randomString = Math.random().toString(36).substring(2, 8)
  const extension = originalName.split('.').pop()?.toLowerCase() || 'jpg'
  
  return `${organizationId}/${type}/${timestamp}-${randomString}.${extension}`
}

// Validate file
function validateFile(file: File): { valid: boolean; error?: string } {
  // Check file type
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file type. Allowed types: ${ALLOWED_IMAGE_TYPES.join(', ')}`
    }
  }
  
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File too large. Maximum size: ${MAX_FILE_SIZE / (1024 * 1024)}MB`
    }
  }
  
  return { valid: true }
}

// POST /api/admin/upload - Upload campaign assets
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const organizationId = formData.get('organization_id') as string
    const uploadType = (formData.get('type') as string) || 'asset'
    
    // Validate required fields
    if (!file) {
      return NextResponse.json(
        {
          success: false,
          error: 'No file provided'
        },
        { status: 400 }
      )
    }
    
    if (!organizationId) {
      return NextResponse.json(
        {
          success: false,
          error: 'organization_id is required'
        },
        { status: 400 }
      )
    }
    
    // Validate file
    const validation = validateFile(file)
    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error
        },
        { status: 400 }
      )
    }
    
    // Verify organization exists
    const supabase = createSupabaseAdminClient()
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', organizationId)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        {
          success: false,
          error: 'Organization not found'
        },
        { status: 404 }
      )
    }
    
    // Generate unique filename
    const fileName = generateFileName(file.name, organizationId, uploadType as 'hero' | 'asset' | 'checkpoint')
    
    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer()
    const fileBuffer = new Uint8Array(arrayBuffer)
    
    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('campaign-assets')
      .upload(fileName, fileBuffer, {
        contentType: file.type,
        upsert: false
      })
    
    if (uploadError) {
      console.error('Upload error:', uploadError)
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to upload file',
          details: uploadError.message
        },
        { status: 500 }
      )
    }
    
    // Get public URL
    const { data: urlData } = supabase.storage
      .from('campaign-assets')
      .getPublicUrl(fileName)
    
    const publicUrl = urlData.publicUrl
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ASSET_UPLOAD',
        entity: 'file',
        details: {
          organization_id: organizationId,
          file_name: file.name,
          file_size: file.size,
          file_type: file.type,
          upload_type: uploadType,
          storage_path: fileName,
          public_url: publicUrl
        }
      }])
    
    return NextResponse.json({
      success: true,
      data: {
        url: publicUrl,
        fileName: fileName,
        originalName: file.name,
        size: file.size,
        type: file.type,
        uploadType: uploadType
      },
      message: 'File uploaded successfully'
    })
    
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}

// DELETE /api/admin/upload - Delete uploaded file
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const filePath = searchParams.get('file_path')
    const organizationId = searchParams.get('organization_id')
    
    if (!filePath || !organizationId) {
      return NextResponse.json(
        {
          success: false,
          error: 'file_path and organization_id are required'
        },
        { status: 400 }
      )
    }
    
    // Verify organization exists and user has access
    const supabase = createSupabaseAdminClient()
    const { data: organization } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', organizationId)
      .single()
    
    if (!organization) {
      return NextResponse.json(
        {
          success: false,
          error: 'Organization not found'
        },
        { status: 404 }
      )
    }
    
    // Verify file belongs to organization (security check)
    if (!filePath.startsWith(`${organizationId}/`)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Access denied - file does not belong to organization'
        },
        { status: 403 }
      )
    }
    
    // Delete file from storage
    const { error: deleteError } = await supabase.storage
      .from('campaign-assets')
      .remove([filePath])
    
    if (deleteError) {
      console.error('Delete error:', deleteError)
      return NextResponse.json(
        {
          success: false,
          error: 'Failed to delete file',
          details: deleteError.message
        },
        { status: 500 }
      )
    }
    
    // Create audit log
    await supabase
      .from('audit_logs')
      .insert([{
        action: 'ASSET_DELETE',
        entity: 'file',
        details: {
          organization_id: organizationId,
          storage_path: filePath
        }
      }])
    
    return NextResponse.json({
      success: true,
      message: 'File deleted successfully'
    })
    
  } catch (error) {
    console.error('Delete error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error'
      },
      { status: 500 }
    )
  }
}