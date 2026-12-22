import React, { useEffect, useState } from 'react'
import { DEFAULT_MIN_COLUMN_WIDTH, HEADER_ROW_HEIGHT, LAYOUT, ROW_HEIGHT } from '../../../elements/grid/body/layout'
import { useText } from './grids'

// Most reads on this screen answer sooner, and their loader would only flash.
export const LOADER_DELAY_MS = 200

const BAR_WIDTHS = [70, 50, 80, 60]

const useDelayed = () => {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), LOADER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])
  return shown
}

// Keeps its height while it waits to show, so the page below stays still.
export const PanelLoader = ({ compact = false }) => {
  const shown = useDelayed()
  const t = useText()
  return (
    <div
      role='status'
      className={shown ? `people-loader${compact ? ' compact' : ''}` : undefined}
      style={{
        display: 'flex',
        flexDirection: compact ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
        gap: 10,
        minHeight: compact ? 40 : 175
      }}
    >
      {shown && (
        <>
          <span className='people-spinner' aria-hidden='true' />
          <span>{t('perun.people.loading')}</span>
        </>
      )}
    </div>
  )
}

const cellStyle = ({ width }) => (width ? { flex: `0 0 ${width}px` } : { flex: '1 1 0', minWidth: DEFAULT_MIN_COLUMN_WIDTH })

// A grid's toolbar, header and height with placeholder rows. The rows have a class of their own, not perun-grid-row.
export const GridLoader = ({ columns, heightRatio }) => {
  const shown = useDelayed()
  const t = useText()
  const height = window.innerHeight * heightRatio
  const rows = Math.max(1, Math.ceil((height - HEADER_ROW_HEIGHT) / ROW_HEIGHT))
  return (
    <div className='people-grid-loader' style={shown ? undefined : { visibility: 'hidden' }}>
      <div className='separator' />
      <div className='react-grid-Toolbar'>
        <div role='status' style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {shown && (
            <>
              <span className='people-spinner small' aria-hidden='true' />
              <span>{t('perun.people.loading')}</span>
            </>
          )}
        </div>
      </div>
      <div className='perun-grid' aria-hidden='true' style={{ ...LAYOUT.grid, height, overflow: 'hidden' }}>
        {/* The sheets shade the header by the grid's scroll position, which a loader has none of. */}
        <div className='perun-grid-head' style={{ position: 'relative', animation: 'none' }}>
          <div style={LAYOUT.headerRow}>
            {columns.map(column => (
              <div key={column.key} className='perun-grid-header-cell' style={{ ...LAYOUT.headerCell, ...cellStyle(column) }}>
                <span className='perun-grid-header-text'>{column.name}</span>
              </div>
            ))}
          </div>
        </div>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className='people-skeleton-row' style={{ display: 'flex', height: ROW_HEIGHT }}>
            {columns.map((column, idx) => (
              <div key={column.key} className='perun-grid-cell' style={{ ...LAYOUT.cell, ...cellStyle(column) }}>
                <span className='people-skeleton-bar' style={{ width: `${BAR_WIDTHS[(row + idx) % BAR_WIDTHS.length]}%` }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
