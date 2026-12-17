import React from 'react'
import { useIntl } from 'react-intl'
import { labelBasePath } from '../../../config'
import { Aside, LEVEL_OPTIONS, codes, column, withAside } from '../People/grids'
import { holdersOf, isAmbiguous } from '../People/aclCatalog'

// The grid's id, which names its export files.
export const PERMISSION_CODES = 'PERMISSION_CODES'
export const KINDS = ['table', 'scoped', 'custom']

const CodeCell = ({ row }) => {
  const { formatMessage } = useIntl()
  const shared = row[`${PERMISSION_CODES}.SHARED`]
  return (
    <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
      <Aside
        text={row[`${PERMISSION_CODES}.LABEL_CODE`]}
        aside={row[`${PERMISSION_CODES}.CONFIG_KEY`]}
        title={formatMessage({ id: `${labelBasePath}.grid_labels.people_grants.config_key` })}
      />
      {shared > 0 && (
        <span className='people-shared-mark' title={formatMessage({ id: 'perun.codes.shared_label' }, { count: shared })}>!</span>
      )}
    </span>
  )
}

// The cell's value keeps the holders' names, so the column's filter and the export work on names.
const HeldBy = ({ row }) => {
  const { formatMessage } = useIntl()
  const groups = row[`${PERMISSION_CODES}.GROUP_COUNT`]
  const direct = row[`${PERMISSION_CODES}.DIRECT_COUNT`]
  const text = groups ? String(groups) : formatMessage({ id: 'perun.codes.held_by_none' })
  return (
    <span className={groups ? undefined : 'people-faint'}>
      <Aside
        text={text}
        aside={direct ? formatMessage({ id: 'perun.codes.direct_short' }, { count: direct }) : undefined}
        title={direct ? formatMessage({ id: 'perun.codes.direct_holders' }, { count: direct }) : undefined}
      />
    </span>
  )
}

export const catalogColumns = (t) => [
  column(t, `${PERMISSION_CODES}.CODE`, { formatter: CodeCell }),
  column(t, `${PERMISSION_CODES}.KIND`, {
    width: 110,
    ...codes(KINDS.map(kind => ({ value: kind, text: t(`perun.codes.kind_${kind}`) })))
  }),
  column(t, `${PERMISSION_CODES}.LEVEL`, { width: 110, ...codes(LEVEL_OPTIONS) }),
  column(t, `${PERMISSION_CODES}.HELD_BY`, { width: 160, formatter: HeldBy })
]

export const catalogRows = (data, { kinds, onlyHeld, t }) => data.acls.filter(acl => kinds.has(acl.kind))
  .map(acl => ({ acl, holders: holdersOf(data, acl.aclId) }))
  .filter(({ holders }) => !onlyHeld || holders.groups.length || holders.direct)
  .map(({ acl, holders }) => {
    const sources = [
      ...holders.groups.map(group => group.name),
      ...(holders.direct ? [t('perun.codes.direct_holders', { count: holders.direct })] : [])
    ]
    return {
      [`${PERMISSION_CODES}.PKID`]: acl.aclId,
      [`${PERMISSION_CODES}.CODE`]: withAside(acl.labelCode, acl.configKey),
      [`${PERMISSION_CODES}.LABEL_CODE`]: acl.labelCode,
      [`${PERMISSION_CODES}.CONFIG_KEY`]: acl.configKey || '',
      [`${PERMISSION_CODES}.SHARED`]: isAmbiguous(data.index, acl.labelCode) ? data.index.byLabel.get(acl.labelCode).length : 0,
      [`${PERMISSION_CODES}.KIND`]: acl.kind,
      [`${PERMISSION_CODES}.LEVEL`]: acl.level,
      [`${PERMISSION_CODES}.HELD_BY`]: sources.join(', '),
      [`${PERMISSION_CODES}.GROUP_COUNT`]: holders.groups.length,
      [`${PERMISSION_CODES}.DIRECT_COUNT`]: holders.direct
    }
  })
