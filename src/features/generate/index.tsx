import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'
import { useSampledNumber, useTweenedNumber } from '@/hooks/useMotion'
import { formatCount, formatDuration, formatNumber } from '@/lib/format'
import { FieldError } from '@/components/Field'
import GlassCard from '@/components/GlassCard'
import Segmented from '@/components/Segmented'
import Stat from '@/components/Stat'
import InviteDevices from './InviteDevices'
import { processors, useGeneration } from './useGeneration'

// One cell of the processor table; read four times a second, like the total speed
const ProcessorSpeed = ({ id, speed }: { id: number; speed: number }) => {
  const displayed = useSampledNumber(speed)
  return (
    <div
      className={cn(
        // Every cell draws its right and bottom line; the table's frame clips the outer
        // ones, so the lines stay whole with an odd number of processors too
        'flex items-baseline justify-between gap-3 border-r border-b border-border/70 px-3 py-2 text-[13px] sm:px-4',
      )}
    >
      <dt className="text-muted-foreground">Processor {String(id + 1).padStart(2, '0')}</dt>
      <dd>
        {formatNumber(displayed)}
        <span className="ml-1 text-muted-foreground">addr/s</span>
      </dd>
    </div>
  )
}

const GenerateAccount = ({
  onFound,
  onAction,
  isInvited = false,
  isActive,
  onBack,
}: {
  onFound: () => void
  /** Back to the account */
  onBack: () => void
  /** Its page is open; leaving it pauses a running search */
  isActive: boolean
  /** Searching for another device that invited this one: a find's row offers the link back */
  isInvited?: boolean
  /** Start, resume or search again: the page brings this card into view */
  onAction: () => void
}) => {
  const {
    isSearching,
    isDone,
    progress,
    elapsedMs,
    error,
    engine,
    setEngine,
    gpuStatus,
    activeWorkers,
    setActiveWorkers,
    start,
    pause,
    reset,
  } = useGeneration({ isActive, isInvited, onFound, onAction })

  const workerSpeeds = Object.entries(progress.workerSpeeds).sort(
    ([a], [b]) => Number(a) - Number(b),
  )
  const totalSpeed = workerSpeeds.reduce((sum, [, speed]) => sum + speed, 0)
  // The count runs up smoothly; speeds are readings, so they show four times a second,
  // like in the speed test, instead of moving every frame
  const checked = useTweenedNumber(progress.checked)
  const speed = useSampledNumber(totalSpeed)

  return (
    <GlassCard
      title="Generate new account"
      // Back to the account, with an arrow, before the title. It waits for a pause, as the
      // account's fields are locked while generating
      leading={
        <Button
          type="button"
          variant="outline"
          title="Back to the account"
          onClick={onBack}
          disabled={isSearching}
        >
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
      }
      actions={
        <>
          <Segmented
            label="Engine"
            options={[
              {
                value: 'gpu',
                label: 'GPU',
                // Selectable while the check runs; only a missing GPU rules it out
                disabled: gpuStatus === 'unavailable',
                title:
                  gpuStatus === 'unavailable'
                    ? 'WebGPU is not available in this browser'
                    : undefined,
              },
              { value: 'cpu', label: 'CPU' },
            ]}
            value={engine}
            onChange={setEngine}
            disabled={isSearching}
          />
        </>
      }
    >
      {engine === 'cpu' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="processors">Processors</Label>
            <span className="text-sm text-muted-foreground">
              {activeWorkers} of {processors}
            </span>
          </div>
          <Slider
            id="processors"
            value={[activeWorkers]}
            onValueChange={([value]) => setActiveWorkers(value)}
            min={1}
            max={processors}
            step={1}
            disabled={isSearching}
          />
        </div>
      )}

      <dl className="grid grid-cols-3 rounded-lg border border-border/70">
        <Stat label="Generated" unit="addrs" value={formatCount(checked)} />
        <Stat label="Speed" unit="addr/s" value={formatCount(speed)} className="border-l" />
        <Stat label="Time" value={formatDuration(elapsedMs)} className="border-l" />
      </dl>

      {/* Every processor the search will use, from before it starts */}
      {engine === 'cpu' && (
        <div className="overflow-hidden rounded-lg border border-border/70">
          <dl className="-mr-px -mb-px grid grid-cols-2">
            {Array.from({ length: activeWorkers }, (_, id) => (
              <ProcessorSpeed key={id} id={id} speed={progress.workerSpeeds[id] ?? 0} />
            ))}
          </dl>
        </div>
      )}

      {error && <FieldError message={`Generating stopped: ${error}`} />}

      {/* One main button in one place: start, then pause, then resume or generate again.
          Reset sits beside Resume; Generate again starts fresh on its own */}
      <div className="mt-auto flex gap-2">
        <Button
          type="button"
          className="h-11 flex-1 text-base"
          onClick={isSearching ? pause : () => void start()}
        >
          {isSearching
            ? 'Pause'
            : isDone
              ? 'Generate again'
              : progress.checked > 0
                ? 'Resume'
                : 'Start'}
        </Button>
        {!isSearching && !isDone && progress.checked > 0 && (
          <Button type="button" variant="outline" className="h-11 flex-1 text-base" onClick={reset}>
            Reset
          </Button>
        )}
      </div>

      <InviteDevices />
    </GlassCard>
  )
}

export default GenerateAccount
