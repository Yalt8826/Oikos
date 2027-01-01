import { partsOf, shortened } from '../street/links'
import './Linked.css'

/** What was written, with the addresses in it to tap. They open outside the app. */
export function Linked({ text }: { text: string }) {
  return (
    <p className="linked">
      {partsOf(text).map(({ text, href, named }, n) =>
        href ? (
          <a key={n} href={href} target="_blank" rel="noreferrer">
            {named ? text : shortened(text)}
          </a>
        ) : (
          text
        ),
      )}
    </p>
  )
}
