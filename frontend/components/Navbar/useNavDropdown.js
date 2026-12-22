import { useEffect, useRef, useState } from 'react'

// Not a <button>: resetting its styles inline would also beat the hover and active colours in the
// deployments' sheets.
export const buttonProps = (onPress) => ({
  role: 'button',
  tabIndex: 0,
  onClick: onPress,
  onKeyDown: (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    if (!event.repeat) onPress(event)
  }
})

export const useNavDropdown = () => {
  const [open, setOpen] = useState(false)
  const openerRef = useRef(null)
  const panelRef = useRef(null)
  const byKeyboard = useRef(false)

  useEffect(() => {
    if (!open) return undefined

    // The Menu's panel comes after the whole bar in the page, so Tab alone would not go there next.
    if (byKeyboard.current) panelRef.current?.querySelector('a[href], [tabindex="0"]')?.focus()

    const closeOutside = ({ target }) => {
      if (!panelRef.current?.contains(target) && !openerRef.current?.contains(target)) setOpen(false)
    }
    // Capturing, so the same Escape does not close the help panel too.
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
      openerRef.current?.focus()
    }

    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', closeOnEscape, true)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', closeOnEscape, true)
    }
  }, [open])

  const toggle = (event) => {
    byKeyboard.current = event.type === 'keydown'
    setOpen(!open)
  }

  return { open, openerRef, panelRef, toggle, close: () => setOpen(false) }
}
