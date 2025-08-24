// This file will be auto-generated from your Supabase schema
// Run: npx supabase gen types typescript --project-id YOUR_PROJECT_ID > lib/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      // Tables will be auto-generated here
      organizations: {
        Row: {
          id: string
          name: string
          subdomain: string
          brand: Json
          options: Json
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          subdomain: string
          brand?: Json
          options?: Json
          note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          subdomain?: string
          brand?: Json
          options?: Json
          note?: string | null
          created_at?: string
        }
        Relationships: []
      }
      // Additional tables will be added here...
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}