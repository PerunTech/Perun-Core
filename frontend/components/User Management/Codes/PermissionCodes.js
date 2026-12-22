import React, { useMemo, useState } from 'react'
import { connect } from 'react-redux'
import { ExportableGrid } from '../../../elements'
import { LEVELS } from '../People/permissionMatrix'
import { holdersOf, isAmbiguous } from '../People/aclCatalog'
import { useAclData } from '../People/useAclData'
import { Banner, InspectorHead, Split, useLabels } from '../People/ui'
import { PanelLoader } from '../People/Loader'
import { KINDS, PERMISSION_CODES, catalogColumns, catalogRows } from './codeGrids'
import CodeBuilder from './CodeBuilder'

const FILTER_FROM = 8

const CodeDetails = ({ data, aclId, openGroup, onClose }) => {
  const t = useLabels()
  const [filter, setFilter] = useState('')
  const entry = data.index.byId.get(String(aclId))
  if (!entry) return null
  const holders = holdersOf(data, aclId)
  const table = data.tables.find(each => String(each.id) === String(entry.resourceId))
  const shared = isAmbiguous(data.index, entry.labelCode) ? data.index.byLabel.get(entry.labelCode) : null
  const facts = [
    t(`perun.codes.kind_${entry.kind}`),
    t('perun.codes.fact_level', { level: LEVELS[entry.level] }),
    ...(table && entry.kind !== 'custom' ? [t('perun.codes.fact_table', { table: table.name })] : []),
    ...(entry.configKey && entry.configKey !== entry.labelCode ? [t('perun.codes.fact_scope', { key: entry.configKey })] : [])
  ]
  const needle = filter.trim().toLowerCase()
  const shown = needle ? holders.groups.filter(group => group.name.toLowerCase().includes(needle)) : holders.groups
  let list
  if (!holders.groups.length) list = <p className='people-note'>{t('perun.codes.held_by_no_group')}</p>
  else if (!shown.length) list = <p className='people-note'>{t('perun.codes.no_group_match')}</p>
  else {
    list = (
      <ul className='people-holders'>
        {shown.map(group => (
          <li key={group.id}>
            <button type='button' className='people-holder' onClick={() => openGroup(group.id)}>{group.name}</button>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <section className='people-code-details'>
      <InspectorHead title={<code>{entry.labelCode}</code>} onClose={onClose} />
      <p className='people-faint'>{facts.join(' · ')}</p>
      {shared && (
        <Banner kind='warn' title={t('perun.codes.shared_title', { count: shared.length })}>
          {t('perun.codes.shared_text')}
        </Banner>
      )}
      <h5>{t('perun.codes.held_by_count', { count: holders.groups.length })}</h5>
      {holders.groups.length > FILTER_FROM && (
        <input
          className='people-input'
          value={filter}
          placeholder={t('perun.codes.filter_groups')}
          aria-label={t('perun.codes.filter_groups')}
          onChange={e => setFilter(e.target.value)}
        />
      )}
      {list}
      {holders.direct > 0 && <p className='people-note'>{t('perun.codes.direct_note', { count: holders.direct })}</p>}
    </section>
  )
}

const PermissionCodes = ({ svSession, openGroup }) => {
  const t = useLabels()
  const acl = useAclData(svSession)
  const [kinds, setKinds] = useState(() => new Set(['scoped', 'custom']))
  const [onlyHeld, setOnlyHeld] = useState(false)
  const [picked, setPicked] = useState(null)
  const [createdCode, setCreatedCode] = useState(null)
  const [clicks, setClicks] = useState(0)
  const [building, setBuilding] = useState(false)
  const { data } = acl

  const columns = useMemo(() => catalogColumns(t), [t])
  const rows = useMemo(() => (data ? catalogRows(data, { kinds, onlyHeld, t }) : []), [data, kinds, onlyHeld, t])

  if (acl.failed) return <div className='people people-codes'><p className='people-empty'>{t('perun.codes.failed')}</p></div>
  if (!data) return <div className='people people-codes'><PanelLoader /></div>

  const counts = Object.fromEntries(KINDS.map(kind => [kind, data.acls.filter(entry => entry.kind === kind).length]))
  const clear = () => {
    setPicked(null)
    setCreatedCode(null)
  }
  const toggleKind = (kind) => {
    clear()
    setKinds(current => {
      const next = new Set(current)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })
  }
  const created = (code) => {
    acl.reload()
    setKinds(current => new Set([...current, 'custom']))
    setPicked(null)
    setCreatedCode(code)
    setBuilding(false)
  }
  const pickedId = picked ?? (createdCode ? data.index.byLabel.get(createdCode)?.[0]?.aclId : null)
  const hasPick = pickedId !== undefined && pickedId !== null

  let inspector
  if (building) inspector = <CodeBuilder data={data} onCreated={created} onCancel={() => setBuilding(false)} />
  else if (hasPick) inspector = <CodeDetails key={pickedId} data={data} aclId={pickedId} openGroup={openGroup} onClose={clear} />
  else inspector = <p className='people-inspector-empty'>{t('perun.codes.pick_code')}</p>

  return (
    <div className='people people-codes'>
      <p className='people-note'>{t('perun.codes.intro')}</p>
      <div className='people-toolbar' style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {KINDS.map(kind => (
          <button key={kind} type='button' className={`people-filter${kinds.has(kind) ? ' on' : ''}`} aria-pressed={kinds.has(kind)} onClick={() => toggleKind(kind)}>
            {t(`perun.codes.filter_${kind}`, { count: counts[kind] })}
          </button>
        ))}
        <button
          type='button'
          className={`people-filter${onlyHeld ? ' on' : ''}`}
          aria-pressed={onlyHeld}
          onClick={() => {
            clear()
            setOnlyHeld(value => !value)
          }}
        >
          {t('perun.codes.only_held')}
        </button>
        <span className='people-faint' style={{ marginLeft: 'auto' }}>
          {t('perun.codes.count', { count: rows.length, total: data.acls.length })}
        </span>
      </div>
      <Split
        label={t('perun.codes.inspector')}
        focusKey={building ? 'building' : hasPick ? `${pickedId}:${clicks}` : null}
        inspector={inspector}
        list={height => (
          <ExportableGrid
            id={PERMISSION_CODES}
            gridType='SEARCH_GRID_DATA'
            configTableName={columns}
            dataTableName={rows}
            minHeight={height}
            onRowClickFunct={(_grid, _rowIdx, row) => {
              setBuilding(false)
              setCreatedCode(null)
              setPicked(row[`${PERMISSION_CODES}.PKID`])
              setClicks(count => count + 1)
            }}
            toggleCustomButton
            customButton={() => setBuilding(true)}
            customButtonLabel={t('perun.codes.new_button')}
            customButtonClassName='people-new-button'
          />
        )}
      />
    </div>
  )
}

const mapStateToProps = (state) => ({
  svSession: state.security.svSession,
})

export default connect(mapStateToProps)(PermissionCodes)
