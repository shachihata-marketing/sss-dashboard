// Utility functions for roulette mechanics and weighted selection

export interface RouletteItem {
  id: string
  title: string
  weight: number
  inventory?: number | null
  coupon_id?: string | null
}

export interface RouletteSpinResult {
  wonItem: RouletteItem
  probability: number
  totalWeight: number
  availableItemsCount: number
}

/**
 * Calculate the total weight of available roulette items
 */
export function calculateTotalWeight(items: RouletteItem[]): number {
  return items
    .filter(item => item.inventory === null || (item.inventory && item.inventory > 0))
    .reduce((sum, item) => sum + item.weight, 0)
}

/**
 * Get available items (those with inventory > 0 or unlimited inventory)
 */
export function getAvailableItems(items: RouletteItem[]): RouletteItem[] {
  return items.filter(item => item.inventory === null || (item.inventory && item.inventory > 0))
}

/**
 * Calculate win probability for a specific item
 */
export function calculateWinProbability(itemWeight: number, totalWeight: number): number {
  if (totalWeight === 0) return 0
  return (itemWeight / totalWeight) * 100
}

/**
 * Simulate weighted roulette selection (client-side simulation)
 * This mimics the server-side stored procedure logic
 */
export function simulateRouletteSelection(items: RouletteItem[]): RouletteSpinResult | null {
  const availableItems = getAvailableItems(items)
  
  if (availableItems.length === 0) {
    return null
  }

  const totalWeight = calculateTotalWeight(items)
  if (totalWeight === 0) {
    return null
  }

  // Generate random number between 1 and totalWeight (inclusive)
  const randomNumber = Math.floor(Math.random() * totalWeight) + 1
  
  let currentWeight = 0
  
  // Sort by ID for consistent ordering (matches database behavior)
  const sortedItems = [...availableItems].sort((a, b) => a.id.localeCompare(b.id))
  
  for (const item of sortedItems) {
    currentWeight += item.weight
    
    if (randomNumber <= currentWeight) {
      const probability = calculateWinProbability(item.weight, totalWeight)
      
      return {
        wonItem: item,
        probability,
        totalWeight,
        availableItemsCount: availableItems.length
      }
    }
  }

  // Fallback (should never reach here with valid data)
  const fallbackItem = sortedItems[sortedItems.length - 1]
  return {
    wonItem: fallbackItem,
    probability: calculateWinProbability(fallbackItem.weight, totalWeight),
    totalWeight,
    availableItemsCount: availableItems.length
  }
}

/**
 * Get probability distribution for all items in a roulette set
 */
export function getRouletteDistribution(items: RouletteItem[]): Array<{
  item: RouletteItem
  probability: number
  isAvailable: boolean
}> {
  const totalWeight = calculateTotalWeight(items)
  
  return items.map(item => {
    const isAvailable = item.inventory === null || (item.inventory && item.inventory > 0)
    const probability = isAvailable ? calculateWinProbability(item.weight, totalWeight) : 0
    
    return {
      item,
      probability,
      isAvailable
    }
  })
}

/**
 * Validate roulette configuration
 */
export function validateRouletteSet(items: RouletteItem[]): {
  valid: boolean
  errors: string[]
  warnings: string[]
} {
  const errors: string[] = []
  const warnings: string[] = []
  
  // Check if any items exist
  if (items.length === 0) {
    errors.push('Roulette must have at least one item')
    return { valid: false, errors, warnings }
  }
  
  // Check for items with zero or negative weight
  const invalidWeightItems = items.filter(item => item.weight <= 0)
  if (invalidWeightItems.length > 0) {
    errors.push(`${invalidWeightItems.length} item(s) have invalid weight (must be > 0)`)
  }
  
  // Check if any items are available
  const availableItems = getAvailableItems(items)
  if (availableItems.length === 0) {
    errors.push('No items are available (all items have zero inventory)')
  }
  
  // Check for very low probability items (< 1%)
  const totalWeight = calculateTotalWeight(items)
  const lowProbabilityItems = availableItems.filter(item => 
    calculateWinProbability(item.weight, totalWeight) < 1
  )
  
  if (lowProbabilityItems.length > 0) {
    warnings.push(`${lowProbabilityItems.length} item(s) have very low win probability (< 1%)`)
  }
  
  // Check for very high probability items (> 50%)
  const highProbabilityItems = availableItems.filter(item => 
    calculateWinProbability(item.weight, totalWeight) > 50
  )
  
  if (highProbabilityItems.length > 0) {
    warnings.push(`${highProbabilityItems.length} item(s) have very high win probability (> 50%)`)
  }
  
  // Check for imbalanced weights (one item has > 80% of total weight)
  const dominantItems = availableItems.filter(item => 
    calculateWinProbability(item.weight, totalWeight) > 80
  )
  
  if (dominantItems.length > 0) {
    warnings.push('Roulette is heavily weighted toward one item (> 80% probability)')
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  }
}

/**
 * Generate roulette statistics
 */
export function generateRouletteStats(items: RouletteItem[]): {
  totalItems: number
  availableItems: number
  totalWeight: number
  averageWeight: number
  minProbability: number
  maxProbability: number
  hasUnlimitedInventory: boolean
  hasLimitedInventory: boolean
} {
  const availableItems = getAvailableItems(items)
  const totalWeight = calculateTotalWeight(items)
  const probabilities = availableItems.map(item => 
    calculateWinProbability(item.weight, totalWeight)
  )
  
  return {
    totalItems: items.length,
    availableItems: availableItems.length,
    totalWeight,
    averageWeight: availableItems.length > 0 ? totalWeight / availableItems.length : 0,
    minProbability: probabilities.length > 0 ? Math.min(...probabilities) : 0,
    maxProbability: probabilities.length > 0 ? Math.max(...probabilities) : 0,
    hasUnlimitedInventory: items.some(item => item.inventory === null),
    hasLimitedInventory: items.some(item => item.inventory !== null)
  }
}