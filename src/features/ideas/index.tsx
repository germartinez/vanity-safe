import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useActivityStore } from '@/stores/activityStore'
import GlassCard from '@/components/GlassCard'
import { SettingsFields, type SettingsForm } from '@/account/form'
import { HEXSPEAK, toHexspeak } from './hexspeak'

// Words to put at the start of an address, each its own small card with a button
// that puts it in the Generate form.

type Idea = {
  /** Hex after 0x */
  prefix: string
  word: string
}

// Shortest first within each theme: every extra character makes it 16 times slower
const GROUPS = HEXSPEAK.map(({ title, words }) => ({
  title,
  ideas: words
    .map((word) => ({ word, prefix: toHexspeak(word)! }))
    .sort((a, b) => a.prefix.length - b.prefix.length),
}))

const matches = ({ word, prefix }: Idea, query: string) => {
  const text = query.trim().toLowerCase()
  if (!text) return true
  return word.toLowerCase().includes(text) || prefix.includes(text.replace(/^0x/, ''))
}

const Ideas = ({ onUse }: { onUse: () => void }) => {
  const isSearching = useActivityStore((state) => state.isSearching)
  const { setValue, trigger } = useFormContext<SettingsForm>()
  const [query, setQuery] = useState('')

  const handleUse = ({ prefix }: Idea) => {
    setValue(SettingsFields.prefix, `0x${prefix}`, { shouldDirty: true })
    setValue(SettingsFields.suffix, '', { shouldDirty: true })
    // Only lower case reads as these words; Case sensitive would make it slower for nothing
    setValue(SettingsFields.isCaseSensitive, false, { shouldDirty: true })
    void trigger([SettingsFields.prefix, SettingsFields.suffix])
    onUse()
  }

  const groups = GROUPS.map((group) => ({
    ...group,
    ideas: group.ideas.filter((idea) => matches(idea, query)),
  })).filter((group) => group.ideas.length > 0)

  return (
    <div className="flex flex-col gap-8">
      <GlassCard title="Ideas">
        <p className="-mt-2 text-sm text-muted-foreground">Words spelled in hex.</p>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a word or hex"
          aria-label="Find a word or hex"
          autoComplete="off"
          spellCheck={false}
          className="h-10"
        />
      </GlassCard>
      <div className="flex flex-col gap-8">
        {groups.length === 0 && (
          <p className="text-sm text-muted-foreground">No words match “{query.trim()}”.</p>
        )}
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title} className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">{group.title}</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {group.ideas.map((idea) => (
                <li
                  key={idea.prefix}
                  className="glass-card flex min-w-0 items-start gap-2 rounded-xl p-4"
                >
                  <div className="min-w-0 flex-1">
                    {/* Shown the way a generated address shows its match */}
                    <div className="text-base break-all text-muted-foreground normal-nums">
                      0x<span className="font-semibold text-primary">{idea.prefix}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">{idea.word}</div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="-mt-1 -mr-1 shrink-0"
                    onClick={() => handleUse(idea)}
                    disabled={isSearching}
                    title={isSearching ? 'Pause Generate first' : undefined}
                  >
                    Use
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

export default Ideas
