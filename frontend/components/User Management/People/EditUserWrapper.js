import React, { useState } from 'react'
import { useIntl } from 'react-intl'
import { connect } from 'react-redux'
import { ComponentManager } from '../../../client'
import PasswordDialog from '../MyProfile/PasswordDialog'

const EditUserWrapper = (props) => {
    const intl = useIntl()
    const [show, setShow] = useState(false)
    return (
        <>
            {props.children}
            <button type='button' className='my-profile-remove' onClick={() => setShow(true)}>
                {intl.formatMessage({ id: 'perun.my_profile.change_password', defaultMessage: 'perun.my_profile.change_password' })}
            </button>

            {show && (
                <PasswordDialog
                    className='people-modal'
                    bodyClassName='user-mng-dashboard user-mng edit-user-wrapper'
                    username={ComponentManager.getStateForComponent(props.formid, 'formTableData')?.['USER_NAME']}
                    svSession={props.svSession}
                    onHide={() => setShow(false)}
                />
            )}
        </>
    )
}
const mapStateToProps = (state) => ({
    svSession: state.security.svSession,
})
export default connect(mapStateToProps)(EditUserWrapper)
