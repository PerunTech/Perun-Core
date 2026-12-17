import React from 'react';
import ReactDOM from 'react-dom';
import { createRoot } from 'react-dom/client';
import PropTypes from 'prop-types';
import { Provider, connect, useDispatch, useSelector } from 'react-redux';
import axios from 'axios'
import md5 from 'md5'
import * as assets from './assets/index'; // eslint-disable-line
import { Link } from 'react-router-dom';
import { generatePath } from 'react-router'
import { createHashHistory } from 'history';
import { IntlContext, useIntl } from 'react-intl';
import IntlStoreProvider from './elements/IntlStoreProvider';
import { updateIntl } from './model/reducers/intlReducer';
import * as redux from './model';
import { persistStore } from './model/persist';
import * as elements from './elements';
import { Button, DependencyDropdown, Dropdown, InputElement } from './elements'
import { rejectedResponse } from './functions/rejectedResponse';
import { wasReported } from './functions/reportedErrors';
import { keepEscapeInAlerts } from './functions/alertEscape';
import { Configurator } from './loadConfiguration';
import { router } from './routes/Router';
import Routes from './routes/Routes';
import { Loading } from './components/ComponentsIndex';
import { pluginManager } from './routes/PluginManager';
import { ComponentManager } from './elements/ComponentManager'
import Modal from './components/Modal/Modal.js'
import { RichTextEditor, RichTextView, useRichTextDocument, richTextDocuments } from './components/RichTextEditor'
import Form from '@rjsf/core';
import validator from '@rjsf/validator-ajv8';
import FormManager from './elements/form/FormManager'
import GenericForm from './elements/form/GenericForm'
import ContextMenuPopup from './elements/grid/chrome/ContextMenuPopup'
import CustomGridToolbar from './elements/grid/chrome/CustomGridToolbar'
import ExportableGrid from './elements/grid/ExportableGrid'
import GenericGrid from './elements/grid/GenericGrid'
import GridManager from './elements/grid/GridManager'
import { Tooltip } from 'react-tooltip'
import Swal from 'sweetalert2'
import * as utils from './functions/utils'
import * as cookies from './functions/cookies'
import { currentLanguage, initialLanguage, keepLanguage, setCurrentLanguage } from './functions/language'
import { clearLabelTextCache } from './elements/fieldHelp/helpConfig'
// The last version cut, a release or a candidate (README.md, Versions)
import { version } from '../package.json'

export {
  version,
  React, ReactDOM, createRoot, PropTypes, Provider, connect, useSelector, useDispatch, Link, generatePath, router, pluginManager, redux, elements, utils, Configurator,
  axios, Loading, createHashHistory, md5, Swal, IntlContext, useIntl,
  Form, Tooltip, Button, DependencyDropdown, Dropdown, InputElement, FormManager, GenericForm, ContextMenuPopup, CustomGridToolbar,
  ExportableGrid, GenericGrid, GridManager, ComponentManager, Modal, validator, wasReported,
  RichTextEditor, RichTextView, useRichTextDocument, richTextDocuments
};

axios.interceptors.request.use((config) => {
  const svSession = redux.store?.getState()?.security?.svSession
  if (svSession) {
    config.headers['sessionId'] = svSession
  }
  return config
})

axios.interceptors.response.use((res) => res, rejectedResponse);

keepEscapeInAlerts()

const app = document.getElementById('app');
// The one root, which <Loading /> and <App /> take turns in.
const root = app && createRoot(app);
let persistConfig = {}
let whitelist = []
const whitelistRoot = [
  'checkForInvalidSession',
  'configurator',
  'globalRequestProcessor',
  'gridConfig',
  'intl',
  'security',
  'stateTooltip',
  'userInfo',
  'clickedMenuReducer',
  'moduleLinks',
  'businessLogicReducer'
]

// GA4 through gtag.js, so the ID is a measurement ID (G-...). config sends one page_view at boot.
function initializeGoogleAnalytics() {
  const url = `${window.server}/WsConf/params/get/sys/GOOGLE_ANALYTICS_ID`
  axios.get(url).then(res => {
    const measurementId = res?.data?.VALUE
    if (measurementId) {
      window.dataLayer = window.dataLayer || []
      // gtag.js reads each entry as an `arguments` object, not an array
      window.gtag = function gtag() { window.dataLayer.push(arguments) }
      window.gtag('js', new Date())
      window.gtag('config', measurementId)
      const script = document.createElement('script')
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
      script.async = true
      document.head.appendChild(script)
    }
  }).catch(err => {
    console.error(err)
  })
}
initializeGoogleAnalytics()

function initializeRecaptcha() {
  const url = `${window.server}/WsConf/params/get/sys/GOOGLE_CAPTCHA_ENABLED`
  axios.get(url).then(res => {
    if (res?.data?.VALUE === 'true') {
      const script = document.createElement('script')
      script.src = 'https://www.google.com/recaptcha/api.js?onload=onloadCallback&render=explicit'
      script.async = true
      script.defer = true
      document.body.appendChild(script)
    }
  }).catch(err => {
    console.error(err)
  })
}
initializeRecaptcha()

const App = () => (
  <Provider store={redux.store}>
    <IntlStoreProvider>
      <Routes />
    </IntlStoreProvider>
  </Provider>
)

window.core = { React, ReactDOM, createRoot, Provider, connect, useSelector, useDispatch, Link, router, pluginManager, redux, elements, Configurator }

let appBootstrapPromise
function waitForAppBootstrap() {
  if (!appBootstrapPromise) {
    appBootstrapPromise = router.waitForPlugins().catch((error) => {
      console.error('Plugin bootstrap failed:', error)
    })
  }
  return appBootstrapPromise
}

function renderApp() {
  waitForAppBootstrap().then(() => {
    root?.render(<App />);
  })
}

function getAdditionalLabels(allLabels, locale, language, additionalLabels) {
  redux.dataToRedux((response) => {
    redux.store.dispatch(updateIntl({ locale: locale, messages: { ...allLabels, ...response } }));
    renderApp()
  },
    'security',
    'temp',
    'MAIN_LABELS',
    language,
    additionalLabels
  );
}

// Load a language's labels from the server and re-render the app in it. `language` (`en_US`) may be
// a promise of one, and `locale` (react-intl's, `en-US`) defaults to the language's own.
function loadLanguage(language, locale) {
  clearLabelTextCache()
  root?.render(<Loading />);
  persistStore(redux.store, persistConfig, () => {
    Promise.resolve(language).then((language) => {
      setCurrentLanguage(language)
      const intlLocale = locale || language.replace('_', '-')
      redux.dataToRedux((response) => {
        document.documentElement.lang = intlLocale
        redux.store.dispatch(updateIntl({ locale: intlLocale, messages: response }));
        const additionalLabels = cookies.getCookie('additionalLabels')
        if (additionalLabels) {
          getAdditionalLabels(response, intlLocale, language, additionalLabels)
        } else {
          renderApp()
        }
      },
        'security',
        'temp',
        'MAIN_LABELS',
        language,
        'perun'
      );
    })
  })
}

// Also kept for the next page load.
export function changeLanguageAndLocale(locale, language) {
  keepLanguage(language)
  loadLanguage(language, locale)
}

function keepSlices(slices) {
  whitelist.push(...slices)
  persistConfig = {
    whitelist: [...whitelist]
  }
}

// Restores and keeps only the module's slices: going through loadLanguage would re-render the whole app.
export function persistBundleReducers(listOfBundleReducers) {
  keepSlices(listOfBundleReducers)
  persistStore(redux.store, { whitelist: listOfBundleReducers })
}

keepSlices(whitelistRoot)
// The language to start in (functions/language.js)
loadLanguage(currentLanguage() || initialLanguage())
