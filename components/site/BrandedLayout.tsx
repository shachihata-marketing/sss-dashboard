'use client'

import React from 'react'
import { getOrganizationBrandCSS } from '@/lib/organization'
import { cn } from '@/lib/utils'
import Image from 'next/image'

interface BrandedLayoutProps {
  organization: {
    id: string
    name: string
    subdomain: string
    brand: any
  }
  children: React.ReactNode
  className?: string
  showHeader?: boolean
  showFooter?: boolean
}

export function BrandedLayout({
  organization,
  children,
  className,
  showHeader = true,
  showFooter = true
}: BrandedLayoutProps) {
  const brandCSS = getOrganizationBrandCSS(organization.brand)
  const logoUrl = organization.brand?.logoUrl

  // Apply brand CSS variables to the page
  React.useEffect(() => {
    const root = document.documentElement
    Object.entries(brandCSS).forEach(([property, value]) => {
      root.style.setProperty(property, value)
    })

    // Cleanup function to reset styles
    return () => {
      Object.keys(brandCSS).forEach(property => {
        root.style.removeProperty(property)
      })
    }
  }, [brandCSS])

  return (
    <div 
      className={cn("min-h-screen flex flex-col", className)}
      style={{
        backgroundColor: organization.brand?.colors?.background || '#ffffff',
        color: organization.brand?.colors?.text || '#000000'
      }}
    >
      {showHeader && (
        <header 
          className="border-b bg-white/95 backdrop-blur-sm sticky top-0 z-50"
          style={{
            borderColor: organization.brand?.colors?.primary ? `${organization.brand.colors.primary}20` : '#e5e7eb'
          }}
        >
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {logoUrl && (
                  <div className="relative w-8 h-8">
                    <Image
                      src={logoUrl}
                      alt={`${organization.name} logo`}
                      fill
                      className="object-contain"
                    />
                  </div>
                )}
                <h1 
                  className="text-xl font-bold"
                  style={{ color: organization.brand?.colors?.primary || '#000000' }}
                >
                  {organization.name}
                </h1>
              </div>
              
              {/* Optional navigation items can be added here */}
            </div>
          </div>
        </header>
      )}

      <main className="flex-1">
        {children}
      </main>

      {showFooter && (
        <footer 
          className="border-t bg-gray-50"
          style={{
            borderColor: organization.brand?.colors?.primary ? `${organization.brand.colors.primary}20` : '#e5e7eb'
          }}
        >
          <div className="container mx-auto px-4 py-6">
            <div className="text-center text-sm text-gray-600">
              <p>&copy; {new Date().getFullYear()} {organization.name}. All rights reserved.</p>
            </div>
          </div>
        </footer>
      )}
    </div>
  )
}

// Branded button component
interface BrandedButtonProps {
  children: React.ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  brand: any
}

export function BrandedButton({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  className,
  disabled = false,
  type = 'button',
  brand
}: BrandedButtonProps) {
  const baseStyles = "inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
  
  const sizeStyles = {
    sm: "px-3 py-1.5 text-sm",
    md: "px-4 py-2 text-base",
    lg: "px-6 py-3 text-lg"
  }

  const primaryColor = brand?.colors?.primary || '#3b82f6'
  const secondaryColor = brand?.colors?.secondary || '#6b7280'

  const variantStyles = {
    primary: {
      backgroundColor: primaryColor,
      color: 'white',
      borderColor: primaryColor
    },
    secondary: {
      backgroundColor: secondaryColor,
      color: 'white',
      borderColor: secondaryColor
    },
    outline: {
      backgroundColor: 'transparent',
      color: primaryColor,
      borderColor: primaryColor,
      border: `1px solid ${primaryColor}`
    }
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(baseStyles, sizeStyles[size], className)}
      style={variantStyles[variant]}
    >
      {children}
    </button>
  )
}

// Branded card component
interface BrandedCardProps {
  children: React.ReactNode
  className?: string
  brand: any
}

export function BrandedCard({ children, className, brand }: BrandedCardProps) {
  const primaryColor = brand?.colors?.primary || '#3b82f6'
  
  return (
    <div
      className={cn("rounded-lg border bg-white p-6 shadow-sm", className)}
      style={{
        borderColor: `${primaryColor}20`
      }}
    >
      {children}
    </div>
  )
}