#!/usr/bin/env node

// Test script to check Supabase connection and list tables
const { createClient } = require('@supabase/supabase-js')

async function testSupabaseConnection() {
  console.log('Testing Supabase connection...')
  
  // Use the same URL from MCP config
  const supabaseUrl = 'https://pynyypiybhsqohsikxrk.supabase.co'
  
  // We need to get the actual keys - for now let's try with the MCP token
  const supabaseKey = 'sbp_960e1f2d580ababbf3d4fc400041b7ba2fa9be90' // From MCP config
  
  try {
    const supabase = createClient(supabaseUrl, supabaseKey)
    
    console.log('✓ Supabase client created successfully')
    
    // Test basic connection
    console.log('\n--- Testing basic connectivity ---')
    const { data, error } = await supabase
      .from('organizations')
      .select('count', { count: 'exact', head: true })
    
    if (error) {
      console.error('❌ Database connection failed:', error.message)
      return
    }
    
    console.log('✓ Database connection successful')
    console.log(`Organizations count: ${data?.length || 0}`)
    
    // List all tables by querying information_schema
    console.log('\n--- Listing all tables ---')
    const { data: tables, error: tablesError } = await supabase
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public')
      .order('table_name')
    
    if (tablesError) {
      console.error('❌ Failed to list tables:', tablesError.message)
      
      // Try alternative approach - list some known tables
      console.log('\n--- Checking known tables ---')
      const knownTables = [
        'organizations',
        'campaigns', 
        'checkpoints',
        'coupons',
        'pages',
        'stamp_collections',
        'roulette_sets',
        'roulette_items'
      ]
      
      for (const table of knownTables) {
        try {
          const { error: tableError } = await supabase
            .from(table)
            .select('*', { count: 'exact', head: true })
          
          if (!tableError) {
            console.log(`✓ ${table} - accessible`)
          } else {
            console.log(`❌ ${table} - ${tableError.message}`)
          }
        } catch (err) {
          console.log(`❌ ${table} - ${err.message}`)
        }
      }
    } else {
      console.log('✓ Successfully retrieved table list:')
      tables.forEach(table => {
        console.log(`  - ${table.table_name}`)
      })
    }
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message)
  }
}

testSupabaseConnection().catch(console.error)