import { createClient } from '@supabase/supabase-js'
import { Database } from './database.types'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL environment variable')
}

if (!supabaseAnonKey) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable')
}

// Public client with RLS enabled (for client-side usage)
export const supabasePublic = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
})

// Admin client with service role (bypasses RLS, server-side only)
export const supabaseAdmin = createClient<Database>(supabaseUrl, supabaseServiceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

// Client factory for server-side operations
export function createSupabaseClient() {
  return createClient<Database>(supabaseUrl, supabaseAnonKey)
}

// Admin client factory for server-side admin operations
export function createSupabaseAdminClient() {
  if (!supabaseServiceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable')
  }
  
  return createClient<Database>(supabaseUrl, supabaseServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

// Utility to check if we're in server environment
export const isServer = typeof window === 'undefined'

// Public client factory with organization context (for public API endpoints)
export function createSupabasePublicClient() {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

// Organization-scoped client with RLS context (server-side)
export function createOrgScopedSupabaseClient(organizationId?: string) {
  const client = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
  
  // Set organization context for RLS if provided
  if (organizationId) {
    // This will be used by the get_current_org_id() function in RLS policies
    client.functions.invoke = async (functionName: string, options?: any) => {
      return client.functions.invoke(functionName, {
        ...options,
        headers: {
          ...options?.headers,
          'x-organization-id': organizationId
        }
      })
    }
  }
  
  return client
}

// Export client based on environment
export const supabase = isServer ? supabaseAdmin : supabasePublic