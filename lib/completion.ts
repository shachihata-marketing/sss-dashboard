import { CompletionPolicy, Checkpoint, ValidationResult } from './types'

// Completion evaluation result
export interface CompletionResult {
  completed: boolean
  remaining?: number
  missing_checkpoints?: string[]
  progress?: Record<string, number>
  next_required?: string[]
}

/**
 * Evaluates if a campaign is completed based on the completion policy and collected stamps
 * This is the single source of truth for completion logic (used both client and server side)
 */
export function evaluateCompletion(
  policy: CompletionPolicy,
  collectedCheckpointIds: string[],
  allCheckpoints: Checkpoint[]
): CompletionResult {
  const collected = new Set(collectedCheckpointIds)
  
  switch (policy.mode) {
    case 'ALL': {
      const totalCheckpoints = allCheckpoints.length
      const collectedCount = collected.size
      const missing = allCheckpoints
        .filter(cp => !collected.has(cp.id))
        .map(cp => cp.id)
      
      return {
        completed: collectedCount === totalCheckpoints,
        remaining: totalCheckpoints - collectedCount,
        missing_checkpoints: missing,
      }
    }
    
    case 'AT_LEAST': {
      const required = policy.n
      const collectedCount = collected.size
      
      return {
        completed: collectedCount >= required,
        remaining: Math.max(0, required - collectedCount),
      }
    }
    
    case 'SPECIFIC_SET': {
      const requiredIds = new Set(policy.required_checkpoint_ids)
      const hasAllRequired = policy.required_checkpoint_ids.every(id => collected.has(id))
      const missing = policy.required_checkpoint_ids.filter(id => !collected.has(id))
      
      return {
        completed: hasAllRequired,
        missing_checkpoints: missing,
        remaining: missing.length,
      }
    }
    
    case 'PER_CATEGORY_AT_LEAST': {
      const progress: Record<string, number> = {}
      const missing: string[] = []
      let allCategoriesMet = true
      
      // Count collected stamps per category
      for (const checkpoint of allCheckpoints) {
        const category = checkpoint.category || 'default'
        if (!progress[category]) progress[category] = 0
        if (collected.has(checkpoint.id)) {
          progress[category]++
        }
      }
      
      // Check if each category meets the requirement
      for (const [category, required] of Object.entries(policy.per_category)) {
        const current = progress[category] || 0
        if (current < required) {
          allCategoriesMet = false
          // Find missing checkpoints in this category
          const categoryCheckpoints = allCheckpoints
            .filter(cp => (cp.category || 'default') === category)
            .filter(cp => !collected.has(cp.id))
            .slice(0, required - current)
          missing.push(...categoryCheckpoints.map(cp => cp.id))
        }
      }
      
      return {
        completed: allCategoriesMet,
        progress,
        missing_checkpoints: missing,
        remaining: missing.length,
      }
    }
    
    case 'SEQUENCE': {
      const sequenceIds = policy.sequence_ids
      let completedSequence = 0
      
      // Find the longest completed sequence from the beginning
      for (let i = 0; i < sequenceIds.length; i++) {
        if (collected.has(sequenceIds[i])) {
          completedSequence = i + 1
        } else {
          break
        }
      }
      
      const isCompleted = completedSequence === sequenceIds.length
      const nextRequired = isCompleted ? [] : [sequenceIds[completedSequence]]
      
      return {
        completed: isCompleted,
        remaining: sequenceIds.length - completedSequence,
        next_required: nextRequired,
      }
    }
    
    default:
      throw new Error(`Unknown completion policy mode: ${(policy as any).mode}`)
  }
}

/**
 * Validates a completion policy against available checkpoints
 */
export function validateCompletionPolicy(
  policy: CompletionPolicy,
  checkpoints: Checkpoint[]
): ValidationResult {
  const errors: string[] = []
  const checkpointIds = new Set(checkpoints.map(cp => cp.id))
  
  switch (policy.mode) {
    case 'ALL':
      if (checkpoints.length === 0) {
        errors.push('Cannot use ALL mode with no checkpoints')
      }
      break
      
    case 'AT_LEAST':
      if (policy.n > checkpoints.length) {
        errors.push(`AT_LEAST requires ${policy.n} stamps but only ${checkpoints.length} checkpoints exist`)
      }
      if (policy.n < 1) {
        errors.push('AT_LEAST must require at least 1 stamp')
      }
      break
      
    case 'SPECIFIC_SET':
      if (policy.required_checkpoint_ids.length === 0) {
        errors.push('SPECIFIC_SET must specify at least one checkpoint')
      }
      for (const id of policy.required_checkpoint_ids) {
        if (!checkpointIds.has(id)) {
          errors.push(`Required checkpoint ${id} does not exist`)
        }
      }
      break
      
    case 'PER_CATEGORY_AT_LEAST':
      const availableCategories = new Set(
        checkpoints.map(cp => cp.category || 'default')
      )
      
      for (const [category, required] of Object.entries(policy.per_category)) {
        if (!availableCategories.has(category)) {
          errors.push(`Category '${category}' has no checkpoints`)
          continue
        }
        
        const categoryCheckpoints = checkpoints.filter(
          cp => (cp.category || 'default') === category
        )
        
        if (required > categoryCheckpoints.length) {
          errors.push(
            `Category '${category}' requires ${required} stamps but only has ${categoryCheckpoints.length} checkpoints`
          )
        }
        
        if (required < 1) {
          errors.push(`Category '${category}' must require at least 1 stamp`)
        }
      }
      break
      
    case 'SEQUENCE':
      if (policy.sequence_ids.length === 0) {
        errors.push('SEQUENCE must specify at least one checkpoint')
      }
      
      for (const id of policy.sequence_ids) {
        if (!checkpointIds.has(id)) {
          errors.push(`Sequence checkpoint ${id} does not exist`)
        }
      }
      
      // Check for duplicates in sequence
      const uniqueIds = new Set(policy.sequence_ids)
      if (uniqueIds.size !== policy.sequence_ids.length) {
        errors.push('SEQUENCE cannot contain duplicate checkpoints')
      }
      break
  }
  
  return {
    valid: errors.length === 0,
    errors,
  }
}

/**
 * Get a human-readable description of the completion policy
 */
export function getCompletionPolicyDescription(
  policy: CompletionPolicy,
  checkpoints: Checkpoint[]
): string {
  switch (policy.mode) {
    case 'ALL':
      return `Collect all ${checkpoints.length} stamps`
      
    case 'AT_LEAST':
      return `Collect at least ${policy.n} stamps`
      
    case 'SPECIFIC_SET':
      const requiredTitles = checkpoints
        .filter(cp => policy.required_checkpoint_ids.includes(cp.id))
        .map(cp => cp.title)
      return `Collect specific stamps: ${requiredTitles.join(', ')}`
      
    case 'PER_CATEGORY_AT_LEAST':
      const categoryDescriptions = Object.entries(policy.per_category)
        .map(([category, count]) => `${count} from ${category}`)
      return `Collect ${categoryDescriptions.join(', ')}`
      
    case 'SEQUENCE':
      const sequenceTitles = checkpoints
        .filter(cp => policy.sequence_ids.includes(cp.id))
        .sort((a, b) => policy.sequence_ids.indexOf(a.id) - policy.sequence_ids.indexOf(b.id))
        .map(cp => cp.title)
      return `Collect in sequence: ${sequenceTitles.join(' → ')}`
      
    default:
      return 'Unknown completion policy'
  }
}

/**
 * Get progress percentage for display
 */
export function getCompletionProgress(
  policy: CompletionPolicy,
  collectedCheckpointIds: string[],
  allCheckpoints: Checkpoint[]
): number {
  const result = evaluateCompletion(policy, collectedCheckpointIds, allCheckpoints)
  
  if (result.completed) return 100
  
  switch (policy.mode) {
    case 'ALL':
      return Math.round((collectedCheckpointIds.length / allCheckpoints.length) * 100)
      
    case 'AT_LEAST':
      return Math.round((collectedCheckpointIds.length / policy.n) * 100)
      
    case 'SPECIFIC_SET':
      const collected = policy.required_checkpoint_ids.filter(id => 
        collectedCheckpointIds.includes(id)
      ).length
      return Math.round((collected / policy.required_checkpoint_ids.length) * 100)
      
    case 'PER_CATEGORY_AT_LEAST':
      // Average progress across all categories
      const categoryProgress = Object.entries(policy.per_category).map(([category, required]) => {
        const categoryCollected = allCheckpoints
          .filter(cp => (cp.category || 'default') === category)
          .filter(cp => collectedCheckpointIds.includes(cp.id))
          .length
        return Math.min(categoryCollected / required, 1)
      })
      return Math.round((categoryProgress.reduce((sum, p) => sum + p, 0) / categoryProgress.length) * 100)
      
    case 'SEQUENCE':
      let sequenceProgress = 0
      for (const id of policy.sequence_ids) {
        if (collectedCheckpointIds.includes(id)) {
          sequenceProgress++
        } else {
          break
        }
      }
      return Math.round((sequenceProgress / policy.sequence_ids.length) * 100)
      
    default:
      return 0
  }
}