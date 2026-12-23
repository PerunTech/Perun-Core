import React from 'react'
import { useIntl } from 'react-intl'
import { ReactBootstrap } from '../../../elements'
import PasswordForm from './PasswordForm'
const { Modal } = ReactBootstrap

const PasswordDialog = ({ username, svSession, onHide, className = '', bodyClassName }) => {
    const intl = useIntl()
    const t = (id) => intl.formatMessage({ id, defaultMessage: id })
    return (
        <Modal className={`admin-console-unit-modal edit-user-password-modal ${className}`} show onHide={onHide} aria-labelledby='password-dialog-title'>
            <Modal.Header className='admin-console-unit-modal-header' closeButton closeLabel={t('perun.main.forms.close')}>
                <Modal.Title id='password-dialog-title' as='h2'>{t('perun.my_profile.change_password')}</Modal.Title>
            </Modal.Header>
            <Modal.Body className='admin-console-unit-modal-body'>
                <div className={bodyClassName}>
                    <PasswordForm username={username} svSession={svSession} onClose={onHide} />
                </div>
            </Modal.Body>
            <Modal.Footer className='admin-console-unit-modal-footer' />
        </Modal>
    )
}

export default PasswordDialog
