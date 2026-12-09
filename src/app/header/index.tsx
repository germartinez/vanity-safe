import Logo from './Logo'

const Header = () => (
  <header className="flex flex-col gap-5">
    <Logo />
    <p className="max-w-[30ch] text-base leading-relaxed text-muted-foreground sm:text-lg">
      Generate vanity Safe smart accounts
    </p>
  </header>
)

export default Header
