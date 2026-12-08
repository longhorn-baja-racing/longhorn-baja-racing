import type { ReactNode } from "react"

type Props = {
  /** Small label above the heading; standalone pages use it, home sections do not. */
  label?: string
  id: string
  title: ReactNode
  lede?: ReactNode
  /** Heading level: h2 on the home page, h1 on standalone pages. */
  as?: "h1" | "h2"
  children?: ReactNode
}

/** Heading, optional label, and optional one-line lede shared by every section. */
export default function SectionIntro({ label, id, title, lede, as: Tag = "h2", children }: Props) {
  return (
    <header className="section-intro">
      {label && <p className="eyebrow">{label}</p>}
      <Tag id={id} className="section-title">{title}</Tag>
      {lede && <p className="section-lede">{lede}</p>}
      {children}
    </header>
  )
}
