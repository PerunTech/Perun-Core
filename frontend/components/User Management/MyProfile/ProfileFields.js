import React from 'react'
import { useIntl } from 'react-intl'
import { Icon } from '../../../elements'
import HelpFieldTemplate from '../../../elements/fieldHelp/HelpFieldTemplate'

// The fields the user can change first, then the ones the server marks read-only.
const ProfileFields = ({ idSchema, properties, uiSchema }) => {
    const intl = useIntl()
    const isLocked = ({ name }) => Boolean(uiSchema?.[name]?.['ui:readonly'])
    const locked = properties.filter(isLocked)
    return (
        <fieldset id={idSchema.$id}>
            {properties.filter(property => !isLocked(property)).map(property => property.content)}
            {locked.length > 0 && (
                <p className='my-profile-locked' style={{ gridColumn: '1 / -1' }}>
                    <Icon name='IconLock' style={{ width: 15, height: 15, flex: 'none' }} aria-hidden='true' />
                    <span>{intl.formatMessage({ id: 'perun.my_profile.only_admin', defaultMessage: 'perun.my_profile.only_admin' })}</span>
                </p>
            )}
            {locked.map(property => property.content)}
        </fieldset>
    )
}

export const profileTemplates = { FieldTemplate: HelpFieldTemplate, ObjectFieldTemplate: ProfileFields }
