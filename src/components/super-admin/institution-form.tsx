"use client"

/**
 * Reusable institution form fields (create + edit), connected to the real
 * Phase 2 APIs: POST /api/super-admin/institutions and
 * PATCH /api/super-admin/institutions/[id].
 */
import * as React from "react"
import { toast } from "sonner"

import { INSTITUTION_TYPES, INSTITUTION_TYPE_LABELS, apiFetch } from "@/components/super-admin/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

export type InstitutionFormValues = {
  name: string
  type: string
  email: string
  contactPerson: string
  phone: string
  address: string
  website: string
  logoUrl: string
  bornActive: boolean
}

export const EMPTY_INSTITUTION_FORM: InstitutionFormValues = {
  name: "",
  type: "SCHOOL",
  email: "",
  contactPerson: "",
  phone: "",
  address: "",
  website: "",
  logoUrl: "",
  bornActive: false,
}

export function InstitutionForm({
  values,
  onChange,
  isEdit,
}: {
  values: InstitutionFormValues
  onChange: (patch: Partial<InstitutionFormValues>) => void
  isEdit?: boolean
}) {
  const set = (key: keyof InstitutionFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange({ [key]: e.target.value } as Partial<InstitutionFormValues>)

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="inst-name">Institution name *</Label>
        <Input id="inst-name" value={values.name} onChange={set("name")} placeholder="e.g. Springfield High School" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-type">Institution type *</Label>
        <Select value={values.type} onValueChange={(v) => onChange({ type: v })}>
          <SelectTrigger id="inst-type">
            <SelectValue placeholder="Select type" />
          </SelectTrigger>
          <SelectContent>
            {INSTITUTION_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {INSTITUTION_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-contact">Contact person</Label>
        <Input id="inst-contact" value={values.contactPerson} onChange={set("contactPerson")} placeholder="Full name" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-email">Email</Label>
        <Input id="inst-email" type="email" value={values.email} onChange={set("email")} placeholder="office@institution.edu" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-phone">Phone</Label>
        <Input id="inst-phone" value={values.phone} onChange={set("phone")} placeholder="+91 …" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="inst-address">Address</Label>
        <Textarea id="inst-address" value={values.address} onChange={set("address")} placeholder="Street, city, state, postal code" className="min-h-[64px]" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-website">Website</Label>
        <Input id="inst-website" value={values.website} onChange={set("website")} placeholder="https://…" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="inst-logo">Logo URL</Label>
        <Input id="inst-logo" value={values.logoUrl} onChange={set("logoUrl")} placeholder="https://…/logo.png (optional)" />
      </div>
      {!isEdit ? (
        <div className="sm:col-span-2 flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <Switch
            id="inst-active"
            checked={values.bornActive}
            onCheckedChange={(v) => onChange({ bornActive: v })}
          />
          <div className="space-y-0.5">
            <Label htmlFor="inst-active" className="cursor-pointer">
              Create as Active
            </Label>
            <p className="text-xs text-muted-foreground">
              Off = PENDING (goes through the standard approval workflow). On = active immediately
              (e.g. after offline onboarding). Both are audited.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export async function submitInstitutionCreate(values: InstitutionFormValues): Promise<void> {
  const res = await apiFetch<{ ok: boolean; institution: { id: string; code: string } }>(
    "/api/super-admin/institutions",
    {
      method: "POST",
      body: JSON.stringify({
        name: values.name,
        type: values.type,
        email: values.email || undefined,
        contactPerson: values.contactPerson || undefined,
        phone: values.phone || undefined,
        address: values.address || undefined,
        website: values.website || undefined,
        ...(values.bornActive ? { status: "ACTIVE" } : {}),
      }),
    },
  )
  toast.success(`Institution created — ${res.institution.code}`)
}

export async function submitInstitutionEdit(id: string, values: InstitutionFormValues): Promise<void> {
  await apiFetch(`/api/super-admin/institutions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      name: values.name,
      type: values.type,
      email: values.email || null,
      contactPerson: values.contactPerson || null,
      phone: values.phone || null,
      address: values.address || null,
      website: values.website || null,
      logoUrl: values.logoUrl || null,
    }),
  })
  toast.success("Institution updated")
}

/** Institution lifecycle transitions — mirrors INSTITUTION_STATUS_TRANSITIONS. */
export const STATUS_ACTIONS: Record<string, Array<{ to: string; label: string; destructive?: boolean; note?: boolean }>> = {
  PENDING: [
    { to: "ACTIVE", label: "Approve institution", note: true },
    { to: "INACTIVE", label: "Reject institution", destructive: true, note: true },
  ],
  ACTIVE: [
    { to: "SUSPENDED", label: "Suspend institution", destructive: true, note: true },
    { to: "INACTIVE", label: "Deactivate institution", destructive: true, note: true },
  ],
  SUSPENDED: [
    { to: "ACTIVE", label: "Reactivate institution", note: true },
    { to: "INACTIVE", label: "Deactivate institution", destructive: true, note: true },
  ],
  INACTIVE: [{ to: "ACTIVE", label: "Reactivate institution", note: true }],
}

export async function submitStatusChange(id: string, to: string, note?: string): Promise<string> {
  const res = await apiFetch<{ ok: boolean; status: string; approved: boolean }>(
    `/api/super-admin/institutions/${id}/status`,
    { method: "POST", body: JSON.stringify({ status: to, note }) },
  )
  return res.approved ? "Institution approved — pending memberships activated." : `Institution is now ${res.status}.`
}

export function FormActions({
  onCancel,
  busy,
  submitLabel = "Save",
}: {
  onCancel: () => void
  busy: boolean
  submitLabel?: string
}) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : submitLabel}
      </Button>
    </div>
  )
}
