import { cn } from '@/lib/utils'
import { VIEWS, type View, navigate, viewPath } from '@/app/useView'

/** The page's sections, stacked under the title */
const Menu = ({ view }: { view: View }) => (
  <nav aria-label="Sections">
    <ul className="flex flex-col gap-1">
      {VIEWS.map(({ id, label }) => {
        const isCurrent = id === view
        return (
          <li key={id}>
            <a
              href={viewPath(id)}
              // Switches in place; a modified click still opens a new tab or window
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                event.preventDefault()
                navigate(id)
              }}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                // Plain text in line with the title above: the current page in full color,
                // the others muted until hovered. The focus outline sits just outside the
                // text, inside the sidebar's padding, so it isn't cut off
                'flex w-fit rounded-sm py-1 text-lg transition-colors sm:text-xl focus-visible:outline-2 focus-visible:outline-offset-4',
                isCurrent
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
            </a>
          </li>
        )
      })}
    </ul>
  </nav>
)

export default Menu
