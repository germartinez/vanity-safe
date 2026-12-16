// Only the version is bundled, not the rest of package.json
import { version } from '../../../package.json'

// The year the page was opened
const YEAR = new Date().getFullYear()

/** Who built it, and the version, linked to the source code */
const Footer = ({ className }: { className?: string }) => (
  <footer className={className}>
    <p className="text-xs text-muted-foreground">
      Built by{' '}
      <a
        href="https://germartinez.com"
        target="_blank"
        rel="noreferrer"
        className="text-foreground underline-offset-4 hover:underline"
      >
        @germago
      </a>
      <span aria-hidden> · </span>
      <a
        href="https://github.com/germartinez/vanity-safe"
        target="_blank"
        rel="noreferrer"
        aria-label={`v${version}, source code on GitHub`}
        className="text-foreground underline-offset-4 hover:underline"
      >
        v{version}
      </a>
      <span aria-hidden> · </span>© {YEAR}
    </p>
  </footer>
)

export default Footer
