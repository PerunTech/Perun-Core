import React from 'react'
import { useIntl } from 'react-intl'
import { connect } from 'react-redux'
import { Loading } from '../../ComponentsIndex'
import { ComponentManager, GenericForm, axios } from '../../../client'
import { ReactBootstrap, Icon, alertUserResponse, alertUserV2 } from '../../../elements'
import { JsonEditor } from '../../JsonEditor'
import SvarogFieldsPanel from './SvarogFieldsPanel'
import {
  parseDbDataArray, normalizeField, downloadJson, buildNewTableExport, buildTableExport, exportProblems, fieldRecordProblems,
  EXPORT_PROBLEMS, FIELD_UISCHEMA_OVERRIDE, isTrue, FLAG_META
} from './svarogTableUtils'
import { getParentTableName, getTableNames } from './svarogTablesApi'
import InvertedMandatoryCheckbox from './InvertedMandatoryCheckbox'
import GuiMetadataWidget from './GuiMetadataWidget'

const FIELD_ADDITIONAL_WIDGETS = { InvertedMandatoryCheckbox }
const { useReducer, useEffect, useRef } = React
const { Modal } = ReactBootstrap

// In place on every render, before rjsf draws the form: a fresh schema copy would lack it, and ui:order names it
const addParentField = (jsonSchema, title, tableNames) => {
  if (!jsonSchema?.properties) return
  jsonSchema.properties.PARENT_NAME ??= { type: 'string' }
  jsonSchema.properties.PARENT_NAME.title = title
  jsonSchema.properties.PARENT_NAME.examples = tableNames
}

const SvarogTableFormWrapper = (props) => {
  const intl = useIntl()
  const fmt = (id) => intl.formatMessage({ id, defaultMessage: id })
  const initialState = {
    loading: false, objectId: undefined,
    tableName: 'SVAROG_FIELDS', selectedFieldObjectId: undefined, selectedTableName: '',
    exportPreview: null, exportServerJson: null, exportFileName: '',
    serverFields: [], fieldsLoading: false, editingTable: false, guiMetadata: undefined,
  }
  const reducer = (currState, update) => ({ ...currState, ...update })
  const [{ loading, objectId, tableName, selectedFieldObjectId, selectedTableName,
    exportPreview, exportServerJson, exportFileName, serverFields, fieldsLoading, editingTable, guiMetadata }, setState] = useReducer(reducer, initialState)

  const guiMetadataRef = useRef(guiMetadata)
  guiMetadataRef.current = guiMetadata
  // A ref, not state: a render the store starts before this component's own update must patch with the same list
  const tableNamesRef = useRef([])

  const { formInstance, formid, svSession } = props
  const parentLabel = intl.formatMessage({ id: 'perun.admin_console.parent_table', defaultMessage: 'Parent table' })
  addParentField(formInstance?.state?.formData, parentLabel, tableNamesRef.current)
  const parentId = formInstance?.state?.formTableData?.PARENT_ID

  useEffect(() => {
    getObjectId()
  }, [])

  useEffect(() => {
    if (!svSession) return
    let cancelled = false
    getTableNames(svSession).then(names => {
      if (cancelled) return
      tableNamesRef.current = names
      // rjsf redraws only for a schema that differs from the one it has, which the in-place patch never does
      const schema = formInstance?.state?.formData
      if (!schema?.properties) return
      const next = { ...schema, properties: { ...schema.properties, PARENT_NAME: { ...schema.properties.PARENT_NAME, examples: names } } }
      ComponentManager.setStateForComponent(formid, 'formData', next)
      formInstance.setState({ formData: next })
    }).catch(err => {
      if (!cancelled) alertUserResponse({ response: err })
    })
    return () => { cancelled = true }
  }, [svSession])

  // The form shows the parent by name, so a confirm or an export of an existing table keeps it
  useEffect(() => {
    if (!svSession || !(parentId > 0)) return
    let cancelled = false
    getParentTableName(svSession, parentId).then(name => {
      const current = formInstance?.state?.formTableData
      if (cancelled || !name || !current || current.PARENT_NAME !== undefined) return
      const updated = { ...current, PARENT_NAME: name }
      ComponentManager.setStateForComponent(formid, 'formTableData', updated)
      formInstance.setState({ formTableData: updated })
    }).catch(err => {
      if (!cancelled) alertUserResponse({ response: err })
    })
    return () => { cancelled = true }
  }, [svSession, parentId])

  const showProblems = (titleId, titleDefault, problems) => {
    const list = document.createElement('ul')
    list.style.textAlign = 'left'
    for (const { code, values } of problems) {
      const item = document.createElement('li')
      item.textContent = intl.formatMessage({ id: `perun.admin_console.table_export_${code}`, defaultMessage: EXPORT_PROBLEMS[code] }, values)
      list.appendChild(item)
    }
    alertUserV2({ type: 'warning', title: intl.formatMessage({ id: titleId, defaultMessage: titleDefault }), html: list })
  }

  const checkExport = (exportData) => {
    const problems = exportProblems(exportData)
    if (problems.length > 0) showProblems('perun.admin_console.table_export_problems', 'The table cannot be exported yet', problems)
    return problems.length === 0
  }

  useEffect(() => {
    if (!objectId || objectId === ' ') return
    setState({ fieldsLoading: true })
    const { svSession } = props
    // WsCore/children has the field metadata; getObjectsByParentId is fetched beside it because it
    // translates LABEL_CODE on the server.
    const childrenUrl = `${window.server}/WsCore/children/${svSession}/${objectId}/SVAROG_FIELDS`
    const legacyUrl = `${window.server}/ReactElements/getObjectsByParentId/${svSession}/${objectId}/${tableName}/0`
    Promise.all([axios.get(childrenUrl), axios.get(legacyUrl)]).then(([childrenRes, legacyRes]) => {
      const fields = parseDbDataArray(childrenRes?.data)
      const labelMap = {}
      if (Array.isArray(legacyRes?.data)) {
        for (const row of legacyRes.data) {
          const n = normalizeField(row)
          if (n.OBJECT_ID != null) labelMap[n.OBJECT_ID] = n.LABEL_CODE
        }
      }
      const merged = fields.map(f => labelMap[f.OBJECT_ID] != null ? { ...f, LABEL_CODE: labelMap[f.OBJECT_ID] } : f)
      setState({ serverFields: merged, fieldsLoading: false })
    }).catch((err) => {
      setState({ fieldsLoading: false })
      alertUserResponse({ response: err })
    })
  }, [objectId])

  const getObjectId = () => {
    const { formid } = props
    const objectId = ComponentManager.getStateForComponent(formid, 'objectId')
    const selectedTableName = ComponentManager.getStateForComponent(formid, 'selectedTableName')
    setState({ objectId: objectId || ' ', selectedTableName: selectedTableName || '' })
  }

  const mergedFields = (() => {
    const overrides = props.admConsoleFormData.filter(item => item.recordType === 'FIELD')
    const deletedIds = new Set(overrides.filter(f => f.deleted && f.OBJECT_ID).map(f => f.OBJECT_ID))
    const base = serverFields
      .filter(f => !deletedIds.has(f.OBJECT_ID))
      .map(f => {
        const override = overrides.find(o => o.OBJECT_ID === f.OBJECT_ID && !o.deleted)
        return override ? { ...f, ...override, _pending: true } : f
      })
    const newFields = overrides.filter(f => !f.OBJECT_ID && !f.deleted)
    return [...base, ...newFields.map(f => ({ ...f, _pending: true, _new: true }))]
      .sort((a, b) => (a.SORT_ORDER || 0) - (b.SORT_ORDER || 0))
  })()
  // GenericForm keeps the addSaveFunction it was first given, so onSubmit reads the fields from here
  const mergedFieldsRef = useRef(mergedFields)
  mergedFieldsRef.current = mergedFields

  const { userId } = props.userInfo

  const isNew = objectId === ' '
  const showEditForm = editingTable || isNew

  const tableData = ComponentManager.getStateForComponent(props.formid, 'formTableData')
  const tableOverride = props.admConsoleFormData.find(item => item.recordType === 'TABLE')
  const mergedTableData = tableOverride ? { ...(tableData || {}), ...tableOverride } : tableData
  const qualifier = [mergedTableData?.SCHEMA, mergedTableData?.REPO_NAME].filter(Boolean).join(' / ')

  const cacheTypeLabel = (() => {
    const cacheType = mergedTableData?.CACHE_TYPE
    if (!cacheType) return null
    const jsonSchema = ComponentManager.getStateForComponent(props.formid, 'formData')
    const cacheTypeCodelist = jsonSchema?.properties?.CACHE_TYPE
    const index = cacheTypeCodelist?.enum?.indexOf(cacheType)
    const key = index >= 0 ? cacheTypeCodelist?.enumNames?.[index] : null
    return key ? fmt(key) : cacheType
  })()

  const openPreview = (exportData, serverJson, fileName) => {
    if (checkExport(exportData)) setState({ exportPreview: exportData, exportServerJson: serverJson, exportFileName: fileName })
  }

  const exportJson = async () => {
    const formData = props.admConsoleFormData
    if (!objectId || objectId === ' ') {
      if (formData.length === 0) {
        alertUserV2({
          type: 'info',
          title: fmt('perun.admin_console.nothing_to_export'),
        })
        return
      }
      const table = formData.find(item => item.recordType === 'TABLE')
      openPreview(buildNewTableExport(formData, userId), null, table?.TABLE_NAME || 'EXPORT_TABLE')
      return
    }
    setState({ loading: true })
    let exported
    try {
      const [fieldsRes, tableRes] = await Promise.all([
        axios.get(`${window.server}/WsCore/children/${svSession}/${objectId}/SVAROG_FIELDS`),
        axios.get(`${window.server}/WsCore/object/${svSession}/${objectId}/SVAROG_TABLES`)
      ])
      const tableData = tableRes?.data
      const parentId = tableData?.['com.prtech.svarog_common.DbDataObject']?.parent_id
      const parentName = await getParentTableName(svSession, parentId)
      const fieldsData = Array.isArray(fieldsRes?.data) ? fieldsRes.data[0] : fieldsRes?.data
      exported = buildTableExport({ tableData, fieldsData, parentName, formData, userId })
    } catch (err) {
      console.error(err)
      alertUserResponse({ response: err })
      return
    } finally {
      setState({ loading: false })
    }
    openPreview(exported.exportData, formData.length > 0 ? exported.serverJson : null, selectedTableName)
  }

  const handleExportSave = (json) => {
    if (!checkExport(json)) return
    downloadJson(json, exportFileName)
    const onClose = ComponentManager.getStateForComponent(props.formid, 'onClose')
    if (onClose) onClose()
  }

  const fieldFormId = `SVAROG_FIELDS_FORM_${selectedFieldObjectId}`

  const onDelete = () => {
    const { dispatch } = props
    const formData = ComponentManager.getStateForComponent(fieldFormId, 'formTableData')
    dispatch({ type: 'ADD_ADM_CONSOLE_FORM_DATA', payload: { ...formData, OBJECT_ID: selectedFieldObjectId, recordType: 'FIELD', deleted: true } })
    alertUserV2({
      type: 'info',
      title: fmt('perun.admin_console.field_deleted'),
    })
    setState({ selectedFieldObjectId: undefined })
  }

  const onSubmit = () => {
    const { dispatch } = props
    const formData = ComponentManager.getStateForComponent(fieldFormId, 'formTableData')
    const record = { ...formData, OBJECT_ID: selectedFieldObjectId, GUI_METADATA: guiMetadataRef.current, recordType: 'FIELD' }
    // A field added here cannot be opened again, so it is checked before it joins the table
    const problems = fieldRecordProblems(record, mergedFieldsRef.current)
    if (problems.length > 0) {
      showProblems('perun.admin_console.field_not_confirmed', 'The field cannot be confirmed yet', problems)
      return
    }
    dispatch({ type: 'ADD_ADM_CONSOLE_FORM_DATA', payload: record })
    alertUserV2({
      type: 'info',
      title: fmt('perun.admin_console.field_change_confirmed'),
    })
  }

  const generateFieldForm = () => {
    const { svSession } = props
    return (
      <GenericForm
        params={'READ_URL'}
        key={fieldFormId}
        id={fieldFormId}
        method={`/ReactElements/getTableJSONSchema/${svSession}/${tableName}`}
        uiSchemaConfigMethod={`/ReactElements/getTableUISchema/${svSession}/${tableName}`}
        tableFormDataMethod={`/ReactElements/getTableFormData/${svSession}/${selectedFieldObjectId}/${tableName}`}
        customSave
        addSaveFunction={onSubmit}
        hideBtns={true}
        buttonsArray={[]}
        className={'admin-settings-forms'}
        additionalWidgets={FIELD_ADDITIONAL_WIDGETS}
        uiSchemaOverride={FIELD_UISCHEMA_OVERRIDE}
      />
    )
  }

  return (
    <>
      {loading && <Loading />}
      <div className='svarog-table-buttons-container'>
        <button className='btn-success btn_save_form svarog-table-export-btn' onClick={exportJson}>
          {fmt('perun.admin_console.export_table_and_fields')}
          <span className='download-span'>{<Icon name='IconDatabaseExport' />}</span>
        </button>
      </div>
      {!editingTable && !isNew && mergedTableData?.TABLE_NAME && (
        <div className='stp-card'>
          <div className='stp-header'>
            <span className='stp-table-name'>{mergedTableData.TABLE_NAME}</span>
            {qualifier && <span className='stp-qualifier'>{qualifier}</span>}
            {mergedTableData.PARENT_NAME && <span className='stp-qualifier'>{parentLabel}: {mergedTableData.PARENT_NAME}</span>}
            <button className='stp-edit-btn' onClick={() => setState({ editingTable: true })} title='Edit table'>
              <Icon name='IconPencil' size={18} />
            </button>
          </div>
          <div className='stp-meta-row'>
            {mergedTableData.LABEL_CODE && <span className='stp-label-code'>{mergedTableData.LABEL_CODE}</span>}
            <div className='stp-badges'>
              {FLAG_META.filter(f => isTrue(mergedTableData[f.key])).map(f => (
                <span key={f.key} className='stp-badge' style={{ background: f.color }}>{f.label}</span>
              ))}
              {isTrue(mergedTableData.USE_CACHE) && (
                <span className='stp-badge stp-badge--cache'>
                  CACHE{cacheTypeLabel ? `: ${cacheTypeLabel}` : ''}
                  {mergedTableData.CACHE_SIZE ? ` · ${mergedTableData.CACHE_SIZE}` : ''}
                  {mergedTableData.CACHE_EXPIRY ? ` · ${mergedTableData.CACHE_EXPIRY}s` : ''}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
      <div className={showEditForm ? 'stp-card stp-card--editing' : undefined} style={showEditForm ? undefined : { display: 'none' }}>
        {props.children}
        {showEditForm && (
          <div className='stp-edit-actions'>
            <button type='submit' form={props.formid} className='stp-btn stp-btn--save'>
              <Icon name='IconCheck' size={14} />
            </button>
            {!isNew && (
              <button type='button' className='stp-btn stp-btn--cancel' onClick={() => setState({ editingTable: false })}>
                <Icon name='IconX' size={14} />
              </button>
            )}
          </div>
        )}
      </div>
      {objectId && (
        <div className='sf-split-panel'>
          <div className='sf-entity-box'>
            <div className='sf-entity-box-header'>
              <span>{fmt('perun.admin_console.svarog_fields')}</span>
              <span className='sf-field-count'>{mergedFields.length}</span>
            </div>
            {fieldsLoading
              ? <Loading />
              : (
                <SvarogFieldsPanel
                  fields={mergedFields}
                  selectedObjectId={selectedFieldObjectId}
                  onSelect={(oid) => {
                    const field = mergedFields.find(f => f.OBJECT_ID === oid)
                    setState({ selectedFieldObjectId: oid, guiMetadata: field?.GUI_METADATA || undefined })
                  }}
                  onAdd={() => setState({ selectedFieldObjectId: 0, guiMetadata: undefined })}
                  addLabel={fmt('perun.admin_console.add')}
                />
              )
            }
          </div>
          <div className='sf-form-panel'>
            {selectedFieldObjectId !== undefined
              ? (
                <>
                  <div className='sf-form-panel-toolbar'>
                    {selectedFieldObjectId !== 0 && (
                      <button type='button' className='btn-danger btn_delete_form' onClick={onDelete}>
                        {fmt('perun.admin_console.delete_field')}
                      </button>
                    )}
                    <div className='sf-form-panel-toolbar-right'>
                      <button type='submit' form={fieldFormId} className='btn-success btn_save_form'>
                        {fmt('perun.admin_console.confirm_changes')}
                      </button>
                      <button
                        className='sf-form-close-btn'
                        title={fmt('perun.main.forms.close')}
                        onClick={() => setState({ selectedFieldObjectId: undefined })}
                      >
                        <Icon name='IconX' size={16} />
                      </button>
                    </div>
                  </div>
                  <div className='sf-form-panel-fields'>
                    {generateFieldForm()}
                  </div>
                  <div className='sf-gui-meta-section'>
                    <span className='sf-gui-meta-label'>{fmt('perun.admin_console.gui_metadata')}</span>
                    <GuiMetadataWidget
                      key={selectedFieldObjectId}
                      value={guiMetadata}
                      onChange={(val) => setState({ guiMetadata: val })}
                      fmt={fmt}
                    />
                  </div>
                </>
              )
              : (
                <div className='sf-no-selection'>
                  {mergedFields.length === 0
                    ? fmt('perun.admin_console.add_or_select_field_to_edit')
                    : fmt('perun.admin_console.select_field_to_edit')
                  }
                </div>
              )
            }
          </div>
        </div>
      )}
      {exportPreview && (
        <Modal
          className='admin-console-unit-modal menu-editor-modal'
          show={!!exportPreview}
          onHide={() => setState({ exportPreview: null, exportServerJson: null, exportFileName: '' })}
        >
          <Modal.Header className='admin-console-unit-modal-header menu-editor-header' closeButton>
            <Modal.Title>{exportFileName}</Modal.Title>
          </Modal.Header>
          <Modal.Body className='admin-console-unit-modal-body menu-editor-body'>
            <JsonEditor
              value={exportPreview}
              originalValue={exportServerJson}
              onDownload={handleExportSave}
            />
          </Modal.Body>
          <Modal.Footer className='admin-console-unit-modal-footer menu-editor-footer'></Modal.Footer>
        </Modal>
      )}
    </>
  )
}

const mapStateToProps = (state) => ({
  svSession: state.security.svSession,
  admConsoleFormData: state.admConsoleFormData,
  userInfo: state.userInfo,
})

export default connect(mapStateToProps)(SvarogTableFormWrapper)
