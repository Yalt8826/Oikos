import { expect, test } from 'vitest'
import { partsOf, shortened } from './links'

const linksIn = (text: string) => partsOf(text).flatMap(({ href }) => href ?? [])

test.each([
  ['Join https://zoom.us/j/12?pwd=a.b, then mute', ['https://zoom.us/j/12?pwd=a.b']],
  ['meet.google.com/abc-defg-hij', ['https://meet.google.com/abc-defg-hij']],
  ['(see www.iitb.ac.in).', ['https://www.iitb.ac.in']],
  ['https://en.wikipedia.org/wiki/Heap_(data_structure)', ['https://en.wikipedia.org/wiki/Heap_(data_structure)']],
  ['Two: http://a.in/1\nhttps://b.in/2', ['http://a.in/1', 'https://b.in/2']],
  ['Chapter 3.2/4, and/or the e.g. part. Mail ana@iitb.ac.in/x', []],
  ['javascript:alert(1) file:///etc/passwd', []],
  ['https://', []],
])('the links in %j', (text, links) => {
  expect(linksIn(text)).toEqual(links)
  expect(partsOf(text).map((part) => part.text).join('')).toBe(text) // nothing is lost
})

test('a link with a name shows the name', () => {
  const href = 'https://anagnosis.yalt8826.com/open/c1/p2'
  expect(partsOf(`Maths\n• [2.1 Entropy](${href})\nand https://a.in/1`)).toEqual([
    { text: 'Maths\n• ' },
    { text: '2.1 Entropy', href, named: true },
    { text: '\nand ' },
    { text: 'https://a.in/1', href: 'https://a.in/1' },
  ])
  expect(partsOf('[x](javascript:alert(1)) and [1] (see p. 3)')).toEqual([{ text: '[x](javascript:alert(1)) and [1] (see p. 3)' }])
})

test('a long address is cut off where it is shown', () => {
  expect(shortened('https://www.example.com/')).toBe('example.com')
  expect(shortened(`https://example.com/${'a'.repeat(60)}`)).toHaveLength(40)
})
