import React from 'react'
import PropTypes from 'prop-types'
import { Link } from 'react-router-dom'
import { LEGACY_NAITS, legacyNaitsUrl } from './moduleScreens'

const ModuleLink = ({ moduleId, ...props }) => (
  moduleId === LEGACY_NAITS
    ? <a href={legacyNaitsUrl()} {...props} />
    : <Link to={`/main/${moduleId}`} {...props} />
)

ModuleLink.propTypes = {
  moduleId: PropTypes.string.isRequired
}

export default ModuleLink
