"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Globe2, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export type CountryOption = {
  id: string
  name: string
  code: string
  flagEmoji?: string | null
  region?: string | null
}

interface CountryComboboxProps {
  value: string // country id or "all"
  onChange: (value: string) => void
  countries: CountryOption[]
  className?: string
  ariaLabel?: string
}

/**
 * Searchable country picker.
 * - Opens a popover with a search input + scrollable list.
 * - Closes automatically when a country is selected (onSelect) or on Escape/outside click.
 * - Handles many countries gracefully (virtualized by max-height + scroll).
 */
export function CountryCombobox({
  value,
  onChange,
  countries,
  className,
  ariaLabel = "Country",
}: CountryComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")

  const selected = countries.find((c) => c.id === value)

  // Filtered, sorted, de-duplicated by id (defensive against dupes in data).
  const filtered = React.useMemo(() => {
    const seen = new Set<string>()
    const out: CountryOption[] = []
    const q = query.trim().toLowerCase()
    for (const c of countries) {
      if (seen.has(c.id)) continue
      seen.add(c.id)
      if (!q) {
        out.push(c)
        continue
      }
      if (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.region || "").toLowerCase().includes(q)
      ) {
        out.push(c)
      }
    }
    out.sort((a, b) => a.name.localeCompare(b.name))
    return out
  }, [countries, query])

  const handleSelect = (id: string) => {
    onChange(id === value ? "all" : id)
    setOpen(false)
    setQuery("")
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          className={cn(
            "w-full justify-between font-normal lg:w-[210px]",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <span className="flex items-center gap-1.5 truncate">
            {selected ? (
              <>
                <span className="text-base leading-none">
                  {selected.flagEmoji || "🌍"}
                </span>
                <span className="truncate">{selected.name}</span>
              </>
            ) : (
              <>
                <Globe2 className="h-4 w-4 opacity-60" />
                <span>All countries</span>
              </>
            )}
          </span>
          <ChevronsUpDown className="ml-1 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] min-w-[240px] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <div className="flex h-9 items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 opacity-50" />
            <input
              data-slot="command-input"
              className="placeholder:text-muted-foreground flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none"
              placeholder="Search countries..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search countries"
            />
          </div>
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="all"
                onSelect={() => handleSelect("all")}
                className="cursor-pointer"
              >
                <Globe2 className="h-4 w-4 opacity-60" />
                <span>All countries</span>
                {value === "all" && (
                  <Check className="ml-auto h-4 w-4 text-primary" />
                )}
              </CommandItem>
              {filtered.map((c) => (
                <CommandItem
                  key={c.id}
                  value={c.id}
                  onSelect={() => handleSelect(c.id)}
                  className="cursor-pointer"
                >
                  <span className="text-base leading-none">
                    {c.flagEmoji || "🌍"}
                  </span>
                  <span className="flex-1 truncate">{c.name}</span>
                  {c.region && (
                    <span className="text-xs text-muted-foreground">
                      {c.region}
                    </span>
                  )}
                  {value === c.id && (
                    <Check className="ml-1 h-4 w-4 text-primary" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
