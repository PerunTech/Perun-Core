import React from 'react'
import PropTypes from 'prop-types'
import { getServerOrigin } from '../../functions/utils'
import { useModuleHome } from '../../functions/moduleHome'
import ModuleHome from './ModuleHome'
import ModuleLink from './ModuleLink'

const ModuleCards = ({ modules }) => {
  const home = useModuleHome()
  if (home) return <ModuleHome home={home} modules={modules} />

  return (
    <div id='holderCards' className='holderCards'>
      <div id='mainGrid' className='mainGrid'>
        {modules.map(({ id, title, text, imgPath }) => (
          <ModuleLink key={id} moduleId={id} id={id} className='moduleCard'>
            <div className='box'>
              <div className='cardImgTop'>
                <img src={`${getServerOrigin()}${imgPath}`} />
              </div>
              <div title={text} className='cardBody' >
                <h5 className='card-title'>{title}</h5>
              </div>
            </div>
          </ModuleLink>
        ))}
      </div>
    </div>
  )
}

ModuleCards.propTypes = {
  modules: PropTypes.arrayOf(PropTypes.object).isRequired
}

export default ModuleCards
