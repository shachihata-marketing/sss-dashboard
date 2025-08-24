'use client'

import { useState, useEffect } from 'react'
import { Plus, Edit2, Trash2, Star, Mail, Phone, User } from 'lucide-react'
import { Button, Input, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/ui-components'
import { OrgContact } from '@/lib/types'
import { formatTimestamp } from '@/lib/utils'

interface ContactManagementProps {
  organizationId: string
  organizationName: string
}

const roleOptions = [
  { value: 'main', label: 'Main Contact' },
  { value: 'billing', label: 'Billing' },
  { value: 'ops', label: 'Operations' },
  { value: 'creative', label: 'Creative' },
  { value: 'support', label: 'Support' },
]

export default function ContactManagement({ organizationId, organizationName }: ContactManagementProps) {
  const [contacts, setContacts] = useState<OrgContact[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingContact, setEditingContact] = useState<OrgContact | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'main',
    dept: '',
    remarks: '',
    is_primary: false,
  })

  const fetchContacts = async () => {
    try {
      const response = await fetch(`/api/admin/organizations/${organizationId}/contacts`)
      const result = await response.json()
      if (result.success) setContacts(result.data)
    } catch (error) {
      console.error('Error fetching contacts:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchContacts()
  }, [organizationId])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = editingContact 
        ? `/api/admin/organizations/${organizationId}/contacts/${editingContact.id}`
        : `/api/admin/organizations/${organizationId}/contacts`
      
      const response = await fetch(url, {
        method: editingContact ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      
      if (response.ok) {
        setShowForm(false)
        setFormData({ name: '', email: '', phone: '', role: 'main', dept: '', remarks: '', is_primary: false })
        fetchContacts()
      }
    } catch (error) {
      console.error('Error saving contact:', error)
    }
  }

  const handleDelete = async (contact: OrgContact) => {
    if (confirm(`Delete ${contact.name}?`)) {
      try {
        await fetch(`/api/admin/organizations/${organizationId}/contacts/${contact.id}`, { method: 'DELETE' })
        fetchContacts()
      } catch (error) {
        console.error('Error deleting contact:', error)
      }
    }
  }

  if (loading) return <div className="text-center py-8">Loading contacts...</div>

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">Contacts for {organizationName}</h2>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Contact
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white p-6 rounded-lg border space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input 
              placeholder="Name *" 
              value={formData.name}
              onChange={(e) => setFormData(prev => ({...prev, name: e.target.value}))}
              required 
            />
            <select 
              value={formData.role}
              onChange={(e) => setFormData(prev => ({...prev, role: e.target.value}))}
              className="border rounded px-3 py-2"
            >
              {roleOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <Input 
              placeholder="Email" 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({...prev, email: e.target.value}))}
            />
            <Input 
              placeholder="Phone" 
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({...prev, phone: e.target.value}))}
            />
          </div>
          <div className="flex justify-end space-x-3">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Contact</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Email/Phone</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {contacts.map((contact) => (
            <TableRow key={contact.id}>
              <TableCell>
                <div className="flex items-center space-x-2">
                  {contact.is_primary && <Star className="h-4 w-4 text-yellow-500 fill-current" />}
                  <span className="font-medium">{contact.name}</span>
                </div>
              </TableCell>
              <TableCell>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs">
                  {roleOptions.find(r => r.value === contact.role)?.label}
                </span>
              </TableCell>
              <TableCell>
                <div className="text-sm space-y-1">
                  {contact.email && <div>{contact.email}</div>}
                  {contact.phone && <div>{contact.phone}</div>}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex space-x-2">
                  <Button variant="ghost" size="sm" onClick={() => {
                    setFormData(contact)
                    setEditingContact(contact)
                    setShowForm(true)
                  }}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(contact)}>
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}