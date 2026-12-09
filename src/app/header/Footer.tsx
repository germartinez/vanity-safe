// Only the version is bundled, not the rest of package.json
import { version } from '../../../package.json'

// The year the page was opened
const YEAR = new Date().getFullYear()

/** Who built it, and the version */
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
      <span aria-hidden> · </span>v{version}
      <span aria-hidden> · </span>© {YEAR}
    </p>
  </footer>
)

export default Footer
