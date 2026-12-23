import { useState, type ReactNode } from 'react'
import { SheetActions, Writing } from '../parts/Form'
import { PhotoField, SavedPhoto } from '../parts/Photo'
import { TagField } from '../parts/Tags'
import { TO_READ, useNewPhoto } from '../photos'
import type { Page } from '../street/ops'
import type { Queued } from '../street/storage'
import { tagsIn, withTag } from '../street/tags'
import { addPage, editPage, ONLY_A_PHOTO } from '../writing'

type FormProps = {
  /** The one to change. Nothing: a new note. */
  page?: Page | undefined
  notebook: readonly Page[]
  queue: readonly Queued[]
  /** The tag whose notes are shown: a new note gets it too, as in a folder. */
  tag?: string | null
  /** In a sheet: the way to close it. On a page the form stays, empty again. */
  quiet?: ReactNode
  onSaved?: () => void
}

/** A note of the notebook: words, a photo, tags. One of the first two is enough. */
export function PageForm({ page, notebook, queue, tag = null, quiet, onSaved }: FormProps) {
  const [text, setText] = useState(page?.photo && page.text === ONLY_A_PHOTO ? '' : (page?.text ?? ''))
  const [first] = useState<readonly string[]>(page?.tags ?? (tag === null ? [] : [tag]))
  const [tags, setTags] = useState(first)
  const [typed, setTyped] = useState('')
  const picture = useNewPhoto(TO_READ)
  const known = tagsIn(notebook).map((used) => used.tag)
  const said = text.trim()
  const ready = (said !== '' || picture.photo !== null || page?.photo === true) && picture.state !== 'reading'
  return (
    <form
      {...(page?.photo ? {} : picture.takes)}
      onSubmit={(event) => {
        event.preventDefault()
        if (!ready) return
        const written = { text: said, tags: withTag(tags, typed, known), photo: picture.photo }
        if (page) editPage(page, written)
        else addPage(written)
        onSaved?.()
        if (quiet) return // it slides away as it is
        setText('')
        setTags(first)
        setTyped('')
        picture.remove()
      }}
    >
      <Writing
        label="Note"
        hideLabel
        placeholder={page ? undefined : 'Write a note'}
        value={text}
        onChange={setText}
        maxLength={10_000}
        data-autofocus={(!page && quiet !== undefined) || undefined}
      />
      {page?.photo ? (
        <SavedPhoto of="notes" id={page.id} queue={queue} alt="The photo of this note" />
      ) : (
        <PhotoField {...picture} />
      )}
      <TagField known={known} tags={tags} onTags={setTags} typed={typed} onTyped={setTyped} />
      <SheetActions
        quiet={quiet}
        main={
          <button type="submit" disabled={!ready}>
            {page ? 'Save' : 'Add note'}
          </button>
        }
      />
    </form>
  )
}

type SheetProps = Pick<FormProps, 'page' | 'notebook' | 'queue' | 'tag'> & { onClose: () => void; onDelete: () => void }

export function PageSheet({ onClose, onDelete, ...form }: SheetProps) {
  const isNew = form.page === undefined
  return (
    <>
      <h2>{isNew ? 'New note' : 'Edit note'}</h2>
      <PageForm
        {...form}
        quiet={
          <button type="button" onClick={isNew ? onClose : onDelete}>
            {isNew ? 'Close' : 'Delete'}
          </button>
        }
        onSaved={onClose}
      />
    </>
  )
}
