"use client"

/**
 * Small shared link components for the Super Admin dashboard.
 */

export function InstitutionDetailLink({ id, name, code }: { id: string; name: string; code?: string }) {
  return (
    <a href={`/super-admin/institutions/${id}`} className="group block">
      <span className="block truncate text-sm font-medium group-hover:text-primary group-hover:underline">
        {name}
      </span>
      {code ? <span className="block text-xs text-muted-foreground">{code}</span> : null}
    </a>
  )
}

export function InstitutionMention({ id, name }: { id?: string; name: string }) {
  if (!id) return <span className="text-sm">{name}</span>
  return (
    <a
      href={`/super-admin/institutions/${id}`}
      className="text-sm font-medium text-primary hover:underline"
    >
      {name}
    </a>
  )
}
