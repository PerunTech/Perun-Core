// A react-bootstrap modal takes focus back from an alert shown over it, and then closes on the
// alert's Esc. While an alert is open, any Esc outside it goes to the alert alone.
export function keepEscapeInAlerts() {
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const { classList } = document.body
    if (!classList.contains('swal2-shown') || classList.contains('swal2-toast-shown')) return
    const popup = document.querySelector('.swal2-container .swal2-popup')
    if (!popup || popup.contains(event.target)) return
    event.stopImmediatePropagation()
    popup.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  }, true)
}
