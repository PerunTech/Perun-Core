import React, { useEffect } from 'react'
import { useIntl } from 'react-intl'
import { Link, useHistory, useLocation } from 'react-router-dom'
import { Icon } from '../../elements';

const NotFound = () => {
  const intl = useIntl()
  const history = useHistory()
  const { pathname, search } = useLocation()
  const t = (id) => intl.formatMessage({ id, defaultMessage: id })
  const title = t('perun.main.not_found_title')

  useEffect(() => {
    const idScreen = document.getElementById('identificationScreen')
    if (idScreen) idScreen.innerText = title
  }, [title])

  return (
    <div className='not-found-container'>
      <div className='not-found-content'><Icon name='IconMapOff' aria-hidden='true' /></div>
      <h1 className='not-found-title'>{title}</h1>
      <p className='not-found-text'>{t('perun.main.not_found_text')}</p>
      {pathname !== '/404' && (
        <p className='not-found-text not-found-address' style={{ maxWidth: '100%', overflowWrap: 'anywhere' }}>#{pathname}{search}</p>
      )}
      <div className='not-found-actions' style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        <Link to='/' className='not-found-btn'>
          <Icon name='IconHome' size={18} aria-hidden='true' /><span>{t('perun.main.not_found_btn')}</span>
        </Link>
        {window.history.length > 1 && (
          <button type='button' className='not-found-btn not-found-back' onClick={() => history.goBack()}>
            <Icon name='IconArrowLeft' size={18} aria-hidden='true' /><span>{t('perun.main.not_found_back')}</span>
          </button>
        )}
      </div>
    </div>
  )
}

export default NotFound
