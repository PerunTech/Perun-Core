export function admConsoleFormData (state = [], action) {
  switch (action.type) {
    case 'ADD_ADM_CONSOLE_FORM_DATA': {
      // A table being created has no OBJECT_ID, so each confirm of its form replaces the last
      if (action.payload.recordType === 'TABLE') {
        return [...state.filter(item => item.recordType !== 'TABLE'), action.payload]
      }
      if (!action.payload.OBJECT_ID) {
        return [...state, action.payload]
      }
      const exists = state.some(item => item.OBJECT_ID === action.payload.OBJECT_ID)
      if (exists) {
        return state.map(item =>
          item.OBJECT_ID === action.payload.OBJECT_ID ? action.payload : item
        )
      }
      return [...state, action.payload]
    }

    case 'REMOVE_ADM_CONSOLE_FORM_DATA': {
      return state.filter(item => item.OBJECT_ID !== action.payload)
    }

    case 'UPDATE_ADM_CONSOLE_FORM_DATA': {
      return state.map(item =>
        item.OBJECT_ID === action.payload.OBJECT_ID ? { ...item, ...action.payload } : item
      )
    }

    case 'REPLACE_ALL_ADM_CONSOLE_FORM_DATA': {
      return action.payload
    }

    case 'CLEAN_ADM_CONSOLE_FORM_DATA': {
      return []
    }

    default: {
      return state
    }
  }
}
