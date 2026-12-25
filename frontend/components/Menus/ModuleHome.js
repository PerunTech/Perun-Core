import React from 'react'
import PropTypes from 'prop-types'
import { useIntl } from 'react-intl'
import { Icon } from '../../elements'
import { getServerOrigin } from '../../functions/utils'
import ModuleLink from './ModuleLink'
import { storedModules } from './moduleScreens'

// The server answers a missing long label with null, or with the label's code.
const description = (text) => (/\s/.test(text ?? '') ? text : null)

const ModuleHome = ({ home, modules }) => {
  const intl = useIntl()
  const subtitle = home.subtitle?.[intl.locale] ?? Object.values(home.subtitle ?? {})[0]
  const single = modules.length === 1
  // The switcher's order; the cards come in the order their scripts loaded.
  const order = storedModules().map(({ id }) => id)
  const ordered = [...modules].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))

  return (
    <div id='holderCards' className='module-home'>
      <div className='module-home-side'>
        <div className='module-home-photo'>
          <h1>{home.title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      <div className='module-home-pane'>
        <ul id='mainGrid' className={`module-home-list${single ? ' single' : ''}`}>
          {ordered.map(({ id, title, text, imgPath }) => (
            <li key={id}>
              <ModuleLink moduleId={id} id={id} className='module-home-link'>
                <img src={`${getServerOrigin()}${imgPath}`} alt='' />
                <span className='module-home-text'>
                  <span className='module-home-title'>{title}</span>
                  {description(text) && <span className='module-home-description'>{text}</span>}
                </span>
                <span className='module-home-go'>
                  {single && intl.formatMessage({ id: 'perun.main_menu.open', defaultMessage: 'Open' })}
                  <Icon name='IconArrowRight' />
                </span>
              </ModuleLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

ModuleHome.propTypes = {
  home: PropTypes.shape({ title: PropTypes.string, subtitle: PropTypes.objectOf(PropTypes.string) }).isRequired,
  modules: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default ModuleHome
