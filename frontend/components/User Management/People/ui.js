import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useIntl } from 'react-intl'
import { alertUserV2, Icon } from '../../../elements'
import { useFillHeight } from './fillHeight'

export const useLabels = () => {
  const intl = useIntl()
  return useCallback((id, values) => intl.formatMessage({ id, defaultMessage: id }, values), [intl])
}

export const quietSuccess = (title) => alertUserV2({
  type: 'success', title, toast: true, position: 'bottom-end', showConfirm: false, timer: 2500
})

export const InlineConfirm = ({ message, confirmLabel, danger, busy, onConfirm, onCancel }) => {
  const t = useLabels()
  return (
    <div className='people-confirm' role='alert' style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <span style={{ flex: '1 1 240px' }}>{message}</span>
      <button type='button' className={`people-btn ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={onConfirm}>
        {confirmLabel}
      </button>
      <button type='button' className='people-btn ghost' disabled={busy} onClick={onCancel}>{t('perun.my_profile.cancel')}</button>
    </div>
  )
}

export const Banner = ({ kind = 'info', title, children }) => (
  <div className={`people-banner ${kind}`} role={kind === 'warn' ? 'alert' : 'status'}>
    <b>{title}</b>
    {children && <span>{children}</span>}
  </div>
)

const SIDE_BY_SIDE = 900

// list gets the grid height to use; focusKey changes whenever the inspector should come into view.
export const Split = ({ label, list, inspector, footer, focusKey }) => {
  const [root, setRoot] = useState(null)
  const [listEl, setListEl] = useState(null)
  const [aside, setAside] = useState(null)
  const [wide, setWide] = useState(true)
  const hasInspector = inspector !== undefined
  const side = wide && hasInspector
  // Under the list, the inspector would shrink the list as it grows, so only the list is fitted there.
  const whole = side || !hasInspector
  const [height, setFitted] = useFillHeight(window.innerHeight * 0.5, whole)

  useLayoutEffect(() => {
    if (!root) return undefined
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= SIDE_BY_SIDE))
    observer.observe(root)
    return () => observer.disconnect()
  }, [root])
  useLayoutEffect(() => setFitted(whole ? root : listEl), [whole, root, listEl, setFitted])
  useEffect(() => {
    if (!aside || !focusKey) return
    if (side) aside.firstChild.scrollTop = 0
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    aside.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [focusKey, aside, side])

  return (
    <div ref={setRoot} className={`people-split${side ? ' side' : ''}`}>
      <div style={side ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) clamp(320px, 36%, 460px)', gap: 16 } : { display: 'grid', gap: 16 }}>
        <div ref={setListEl} style={{ minWidth: 0 }}>{list(height)}</div>
        {hasInspector && (
          <aside ref={setAside} className='people-inspector' aria-label={label} style={side ? { position: 'relative', minHeight: 0 } : undefined}>
            <div className='people-inspector-body' style={side ? { position: 'absolute', inset: 0, overflowY: 'auto' } : undefined}>
              {inspector}
            </div>
          </aside>
        )}
      </div>
      {footer}
    </div>
  )
}

export const InspectorHead = ({ title, onClose }) => {
  const t = useLabels()
  return (
    <div className='people-inspector-head' style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <h4 style={{ flex: 1, minWidth: 0 }}>{title}</h4>
      <button type='button' className='people-btn ghost small people-close' aria-label={t('perun.people.close_panel')} title={t('perun.people.close_panel')} onClick={onClose}>
        <Icon name='IconX' size={16} aria-hidden='true' />
      </button>
    </div>
  )
}

export const ViewSwitch = ({ label, views, value, onChange }) => (
  <div className='people-views' role='group' aria-label={label} style={{ display: 'inline-flex', flexWrap: 'wrap' }}>
    {views.map(view => (
      <button
        key={view.value}
        type='button'
        className={`people-view${view.value === value ? ' on' : ''}`}
        aria-pressed={view.value === value}
        onClick={() => onChange(view.value)}
      >
        {view.text}
      </button>
    ))}
  </div>
)
