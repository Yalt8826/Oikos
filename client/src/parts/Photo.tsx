import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { useWide } from '../app'
import { asSource, usePhoto, type NewPhoto, type PhotoOf } from '../photos'
import type { Queued } from '../street/storage'
import { Icon } from './Icon'
import './Photo.css'

/** The buttons for a picture, and the picture once there is one. */
export function PhotoField({ photo, state, over, pick, remove }: NewPhoto) {
  const wide = useWide()
  const input = (camera: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={camera ? 'environment' : undefined}
      onChange={({ target }) => {
        void pick(target.files)
        target.value = '' // so the same one can be chosen again after Remove
      }}
    />
  )
  return (
    <>
      {photo && <img className="new-photo" src={asSource(photo)} alt="The photo you added" />}
      {state === 'unreadable' && <p className="hint">This picture could not be read. Try another one.</p>}
      <div className="photo-buttons" data-over={over}>
        <label>
          <Icon name="camera" />
          {photo ? 'Another one' : wide ? 'Choose a photo, or drop one here' : 'Take a photo'}
          {input(!wide)}
        </label>
        {photo ? (
          <button type="button" className="outlined" onClick={remove}>
            Remove
          </button>
        ) : (
          !wide && (
            <label>
              Choose one
              {input(false)}
            </label>
          )
        )}
      </div>
    </>
  )
}

type SavedProps = { of: PhotoOf; id: string; queue: readonly Queued[]; alt: string }

/** A photo that was kept. A tap opens it over the whole screen, the next one brings it closer. */
export function SavedPhoto({ of, id, queue, alt }: SavedProps) {
  const source = usePhoto(of, id, queue)
  const viewer = useRef<HTMLDialogElement>(null)
  const [near, setNear] = useState(false)
  if (!source) return null

  const zoom = ({ currentTarget: image, clientX, clientY }: MouseEvent<HTMLImageElement>) => {
    const box = image.getBoundingClientRect()
    const [across, down] = [(clientX - box.left) / box.width, (clientY - box.top) / box.height]
    flushSync(() => setNear(!near))
    // What was tapped is what ends up in the middle.
    const room = image.parentElement
    room?.scrollTo(across * image.width - room.clientWidth / 2, down * image.height - room.clientHeight / 2)
  }
  return (
    <>
      <button type="button" className="picture" aria-label={`${alt}. Show it large`} onClick={() => viewer.current?.showModal()}>
        <img src={source} alt="" />
      </button>
      <dialog ref={viewer} className="viewer" aria-label={alt} onClose={() => setNear(false)}>
        <div className="whole" data-near={near}>
          <img src={source} alt={alt} onClick={zoom} />
        </div>
        <button type="button" className="outlined" onClick={() => viewer.current?.close()}>
          Close
        </button>
      </dialog>
    </>
  )
}

/** A small one in a list, fetched only when it comes near the screen. */
export function Thumb({ of, id, queue }: Omit<SavedProps, 'alt'>) {
  const box = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  const source = usePhoto(of, id, queue, near)
  useEffect(() => {
    if (!box.current) return
    const watch = new IntersectionObserver((seen) => seen.some((one) => one.isIntersecting) && setNear(true), {
      rootMargin: '300px',
    })
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  return (
    <span className="thumb" ref={box}>
      {source ? <img src={source} alt="Photo" /> : <Icon name="camera" />}
    </span>
  )
}
