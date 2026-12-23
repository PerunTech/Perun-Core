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
