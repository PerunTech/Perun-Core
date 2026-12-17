import React, { useEffect, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { connect } from 'react-redux'
import { alertUserResponse, ExportableGrid } from '../../../elements'
import GenericGrid from '../../../elements/grid/GenericGrid'
import { getDynamicKey } from '../../../functions/utils'
import { getAccess } from './peopleApi'
import { isActive, sameId } from './people'
import { LEVELS, countWithAccess, filterRows, readMatrix, tableLabel } from './permissionMatrix'
import { accessState } from './accessRoutes'
import { ACCESS, Chips, GRANTS, accessColumns, accessRows, grantRows, otherColumns, otherRows } from './grids'
import { Banner, InspectorHead, Split, ViewSwitch, useLabels } from './ui'
import LevelEditor from './LevelEditor'

const fileSafe = (text) => String(text).replace(/[^\w-]/g, '_')

const Grants = ({ row, label, bypass }) => {
  const t = useLabels()
  const rows = useMemo(() => grantRows(row, t), [row, t])
  let body
  if (bypass) body = <p className='people-note'>{t('perun.people.bypass_row')}</p>
  else if (!rows.length) body = <p className='people-note'>{t('perun.people.no_grants')}</p>
  else {
    body = (
      <ul className='people-grant-list'>
        {rows.map(grant => (
          <li
            key={grant[`${GRANTS}.PKID`]}
            className={['people-grant', grant.additionalClassName].filter(Boolean).join(' ')}
            style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '4px 10px', alignItems: 'center' }}
          >
            <span className='people-level-pill' data-value={grant[`${GRANTS}.LEVEL`]}>{LEVELS[grant[`${GRANTS}.LEVEL`]]}</span>
            <code style={{ overflowWrap: 'anywhere' }}>{grant[`${GRANTS}.CODE`]}</code>
            <span style={{ gridColumn: 2, minWidth: 0 }}><Chips chips={grant[`${GRANTS}.SOURCES`]} /></span>
            <span className='people-faint' style={{ gridColumn: 2 }}>{grant[`${GRANTS}.EFFECT`]}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <section className='people-grants'>
      <h4>{t('perun.people.grants_on', { table: label })}</h4>
      {body}
    </section>
  )
}

const PersonAccess = ({ svSession, person }) => {
  const t = useLabels()
  const { messages } = useIntl()
  const [prefix] = useState(() => getDynamicKey())
  const [loaded, setLoaded] = useState(undefined)
  const [reload, setReload] = useState(0)
  const [failed, setFailed] = useState(false)
  const [onlyWithAccess, setOnlyWithAccess] = useState(true)
  const [showSystem, setShowSystem] = useState(false)
  const [picked, setPicked] = useState(null)
  const [clicks, setClicks] = useState(0)
  const [view, setView] = useState('tables')

  useEffect(() => {
    if (!svSession) return
    let cancelled = false
    getAccess(svSession, person.id).then(body => {
      if (!cancelled) setLoaded(current => ({ body, at: (current?.at ?? 0) + 1 }))
    }).catch(err => {
      if (cancelled) return
      setFailed(true)
      alertUserResponse({ response: err })
    })
    return () => { cancelled = true }
  }, [svSession, person.id, reload])

  const matrix = useMemo(() => (loaded ? readMatrix(loaded.body) : undefined), [loaded])
  const state = useMemo(() => (loaded ? accessState(loaded.body) : undefined), [loaded])
  const label = useMemo(() => (row) => tableLabel(row, messages), [messages])
  const columns = useMemo(() => accessColumns(t), [t])
  const rows = useMemo(() => (matrix
    ? accessRows(filterRows(matrix.rows, { onlyWithAccess, system: showSystem }), { bypass: matrix.bypass, label, t })
    : []), [matrix, onlyWithAccess, showSystem, label, t])
  const otherCols = useMemo(() => otherColumns(t), [t])
  const other = useMemo(() => (matrix && !matrix.bypass ? otherRows(matrix, t) : []), [matrix, t])

  if (failed) return <p className='people-empty'>{t('perun.people.access_failed')}</p>
  if (!matrix) return <p className='people-empty'>{t('perun.people.loading')}</p>

  const pickedRow = matrix.rows.find(row => sameId(row.id, picked))
  const systemCount = matrix.rows.filter(row => row.system).length
  // New rows clear the grid's clicked row, so the grants below go with it.
  const toggle = (set) => {
    setPicked(null)
    set(value => !value)
  }

  const shown = other.length ? view : 'tables'
  let inspector = <p className='people-inspector-empty'>{t('perun.people.pick_table')}</p>
  if (pickedRow) {
    inspector = (
      <>
        <InspectorHead title={label(pickedRow)} onClose={() => setPicked(null)} />
        {!matrix.bypass && (
          <LevelEditor
            key={`editor:${pickedRow.id}:${loaded.at}`}
            person={person}
            row={pickedRow}
            state={state}
            label={label}
            prefix={prefix}
            onApplied={() => setReload(count => count + 1)}
          />
        )}
        <Grants key={`grants:${pickedRow.id}:${loaded.at}`} row={pickedRow} label={label(pickedRow)} bypass={matrix.bypass} />
      </>
    )
  }

  return (
    <div className='people-access-tab'>
      {matrix.bypass && <Banner title={t('perun.people.bypass_title')}>{t('perun.people.bypass_text')}</Banner>}
      {!isActive(person) && <Banner kind='warn' title={t('perun.people.disabled_title')}>{t('perun.people.disabled_text')}</Banner>}
      <div className='people-toolbar' style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {other.length > 0 && (
          <ViewSwitch
            label={t('perun.people.access_views')}
            value={shown}
            onChange={setView}
            views={[
              { value: 'tables', text: t('perun.people.view_tables', { count: countWithAccess(matrix.rows) }) },
              { value: 'other', text: t('perun.people.view_other', { count: other.length }) }
            ]}
          />
        )}
        {shown === 'tables' && (
          <>
            <button
              type='button'
              className={`people-filter${onlyWithAccess ? ' on' : ''}`}
              aria-pressed={onlyWithAccess}
              onClick={() => toggle(setOnlyWithAccess)}
            >
              {t('perun.people.only_with_access')}
            </button>
            {systemCount > 0 && (
              <button
                type='button'
                className={`people-filter${showSystem ? ' on' : ''}`}
                aria-pressed={showSystem}
                onClick={() => toggle(setShowSystem)}
              >
                {t('perun.people.system_tables', { count: systemCount })}
              </button>
            )}
            <span className='people-faint' style={{ marginLeft: 'auto' }}>
              {t('perun.people.tables_with_access', { count: countWithAccess(matrix.rows), total: matrix.rows.length })}
            </span>
          </>
        )}
      </div>
      {shown === 'tables'
        ? (
          <Split
            key='tables'
            label={t('perun.people.access_inspector')}
            focusKey={pickedRow ? `${pickedRow.id}:${clicks}` : null}
            inspector={inspector}
            list={height => (
              <ExportableGrid
                id={`ACCESS_${fileSafe(person.userName || person.id)}`}
                gridType='SEARCH_GRID_DATA'
                configTableName={columns}
                dataTableName={rows}
                minHeight={height}
                onRowClickFunct={(_grid, _rowIdx, row) => {
                  setPicked(row[`${ACCESS}.PKID`])
                  setClicks(count => count + 1)
                }}
              />
            )}
          />
        )
        : (
          <Split
            key='other'
            list={height => (
              <section className='people-other'>
                <GenericGrid
                  id={`${prefix}_OTHER`}
                  gridType='SEARCH_GRID_DATA'
                  configTableName={otherCols}
                  dataTableName={other}
                  minHeight={height}
                />
              </section>
            )}
          />
        )}
    </div>
  )
}

const mapStateToProps = (state) => ({
  svSession: state.security.svSession,
})

export default connect(mapStateToProps)(PersonAccess)
