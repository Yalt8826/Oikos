/** Something for the PC's own list of notifications. One with the same tag takes the place of the last. */
export type Notice = { title: string; text: string; tag: string }

export function notify({ title, text, tag }: Notice, onOpen?: () => void) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const shown = new Notification(title, { body: text, icon: '/icons/icon-512.png', tag })
  shown.onclick = () => {
    if (location.protocol === 'app:') void fetch('/window/forward') // client/pc/main.js: Electron leaves focus() undone
    else window.focus()
    onOpen?.()
  }
}
