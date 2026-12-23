import React, { useState, useEffect, useRef } from 'react';
import { useIntl } from 'react-intl';
import { connect } from 'react-redux';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { GenericForm, Loading, axios, createHashHistory, ComponentManager } from '../../../client';
import { downloadFile } from '../../../functions/utils';
import { alertUserV2, alertUserResponse, Icon } from '../../../elements';
import { store } from '../../../model';
import PasswordDialog from './PasswordDialog';
import { profileTemplates } from './ProfileFields';
import { isPhoto, MAX_PHOTO_KB, PHOTO_TYPES } from './photo';

// Sized inline: some deployments' sheets stretch every svg on this screen.
const SmallIcon = ({ name }) => <Icon name={name} style={{ width: 18, height: 18, flex: 'none' }} aria-hidden='true' />

const optionLabel = (schema, value) => schema?.enumNames?.[schema.enum?.indexOf(value)] ?? value

const MyProfile = (props) => {
    const intl = useIntl()
    const t = (id) => intl.formatMessage({ id, defaultMessage: id })
    const history = createHashHistory()
    const [loading, setLoading] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [img, setImg] = useState(undefined);
    const avatarInputRef = useRef(null);
    useEffect(() => {
        const idScreen = document.getElementById('identificationScreen')
        if (idScreen) {
            idScreen.innerText = intl.formatMessage({ id: 'perun.my_profile', defaultMessage: 'perun.my_profile' });
        }
    }, []);

    useEffect(() => {
        if (props?.userInfo?.avatar?.objectId && props?.userInfo?.avatar?.fileName) {
            downloadFile(props.userInfo.avatar, props.svSession, setImg)
        } else {
            setImg(undefined)
        }
    }, [props.userInfo.avatar, props.svSession]);

    const handleBack = () => {
        // Longer than 2: the user has been navigating in the app.
        if (history.length > 2) {
            history.goBack()
        } else {
            history.push('/main')
        }
    }

    const uploadFile = (file) => {
        setLoading(true);
        const data = new FormData();
        data.append('file', file);
        axios({
            method: 'post',
            data: data,
            url: `${window.server}/ReactElements/uploadAvatar/sid/${props.svSession}`,
        }).then(res => {
            setLoading(false);
            if (res?.data) {
                const resType = res.data?.type?.toLowerCase() || 'info'
                alertUserResponse({ type: resType, response: res })
                if (resType === 'success') {
                    const objectId = res?.data?.data?.objectId || res?.data?.objectId
                    const fileName = res?.data?.data?.fileName || res?.data?.fileName || file?.name || ''
                    const updatedUserInfo = {
                        ...props.userInfo,
                        avatar: {
                            ...(props.userInfo.avatar || {}),
                            objectId,
                            fileName,
                        },
                    }
                    store.dispatch({ type: 'GET_CURRENT_USER_DATA', payload: updatedUserInfo })
                    downloadFile(updatedUserInfo.avatar, props.svSession, setImg)
                }
            }
        }).catch(err => {
            console.error(err);
            setLoading(false);
            alertUserResponse({ response: err })
        });
    }

    const previewAndUpload = (file) => {
        const fileReader = new FileReader()
        fileReader.onloadend = () => {
            const customElement = document.createElement('div')
            // flushSync: SweetAlert takes the element as it is, so it has to be rendered before it is handed over
            flushSync(() => createRoot(customElement).render((
                <div className='my-profile-preview-img'>
                    <img src={fileReader.result} alt='' />
                </div>
            )))
            const confirmLabel = intl.formatMessage({ id: 'perun.my_profile.set_new_avatar', defaultMessage: 'perun.my_profile.set_new_avatar' })
            const cancelLabel = intl.formatMessage({ id: 'perun.my_profile.cancel', defaultMessage: 'perun.my_profile.cancel' })
            const alertParams = {
                confirmButtonText: confirmLabel,
                onConfirm: () => uploadFile(file),
                showCancel: true,
                cancelButtonText: cancelLabel,
                html: customElement
            }
            alertUserV2(alertParams)
        }
        fileReader.readAsDataURL(file)
    }

    const handlePhotoSelection = async (e) => {
        const [file] = e.target.files
        e.target.value = ''
        if (!file) return
        if (file.size / 1024 >= MAX_PHOTO_KB) {
            alertUserV2({ type: 'info', title: t('perun.my_profile.file_too_large') })
            return
        }
        const start = new Uint8Array(await file.slice(0, 4).arrayBuffer())
        if (isPhoto(start)) {
            previewAndUpload(file)
        } else {
            alertUserV2({ type: 'info', title: t('perun.my_profile.not_a_photo') })
        }
    }

    const removePhoto = () => {
        setLoading(true)
        const deleteObj = { 'OBJECT_ID': props.userInfo.avatar.objectId, 'OBJECT_TYPE': 2 }
        axios({
            method: "post",
            data: JSON.stringify(deleteObj),
            url: `${window.server}/ReactElements/deleteObject/${props.svSession}`,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        }).then((res) => {
            setLoading(false)
            if (res?.data) {
                const resType = res.data?.type?.toLowerCase() || 'info'
                alertUserResponse({ type: resType, response: res })
                if (resType === 'success') {
                    setImg(undefined)
                    store.dispatch({ type: 'GET_CURRENT_USER_DATA', payload: { ...props.userInfo, avatar: undefined } })
                }
            }
        }).catch(err => {
            console.error(err)
            setLoading(false)
            alertUserResponse({ response: err })
        });
    }

    const confirmRemovePhoto = () => alertUserV2({
        type: 'warning',
        title: t('perun.my_profile.remove_current_avatar'),
        confirmButtonText: t('perun.my_profile.confirm'),
        confirmButtonColor: '#8d230f',
        onConfirm: removePhoto,
        showCancel: true,
        cancelButtonText: t('perun.my_profile.cancel')
    })

    const handleEditProfile = (e) => {
        let url = `${window.server}/WsAdminConsole/editUser/${props.svSession}/${props.userInfo.userObjectId}`
        axios({
            method: "post",
            data: encodeURIComponent(JSON.stringify(e.formData)),
            url,
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        }).then((res) => {
            alertUserResponse({ response: res })
            ComponentManager.setStateForComponent('MY_PROFILE_FORM', null, {
                saveExecuted: false,
            });
        }).catch(err => {
            alertUserResponse({ response: err, type: 'error' })
            ComponentManager.setStateForComponent('MY_PROFILE_FORM', null, {
                saveExecuted: false,
            });
        });
    };
    const person = props.profileForm?.formTableData
    const username = props.userInfo.username
    const fullName = [person?.FIRST_NAME, person?.LAST_NAME].filter(Boolean).join(' ')
    const userType = optionLabel(props.profileForm?.formData?.properties?.USER_TYPE, person?.USER_TYPE)
    const hasPhoto = Boolean(props.userInfo.avatar?.objectId)

    return (
        <div className="my-profile">
            {loading && <Loading />}
            <div className="my-profile-form-container">
                <button type="button" className="my-profile-back-btn" onClick={handleBack}>
                    <SmallIcon name="IconChevronLeft" />
                    <span>{t('perun.my_profile.back')}</span>
                </button>
                <div className="my-profile-icon-holder">
                    <div className="my-profile-icon">
                        {img ? <img className="my-profile-icon-avatar" src={img} alt={t('perun.my_profile.user_avatar_alt')} /> : <Icon name="IconUserFilled" aria-hidden="true" />}
                    </div>
                    <div className="my-profile-avatar">
                        <h1 className="my-profile-title-large">{fullName || username}</h1>
                        {fullName && <p className="my-profile-username">{username}</p>}
                        {userType && <p className="my-profile-type">{userType}</p>}
                    </div>
                    <div className="my-profile-upload">
                        <input type="file" hidden accept={PHOTO_TYPES} onChange={handlePhotoSelection} ref={avatarInputRef} />
                        <button type="button" className="my-profile-remove my-profile-change-photo" onClick={() => avatarInputRef.current.click()}>
                            <SmallIcon name="IconCamera" /> <span>{t('perun.my_profile.upload_new_avatar')}</span>
                        </button>
                        {hasPhoto && (
                            <button type="button" className="my-profile-remove my-profile-remove-photo" onClick={confirmRemovePhoto}>
                                <SmallIcon name="IconTrash" /> <span>{t('perun.my_profile.remove_avatar')}</span>
                            </button>
                        )}
                        <p className="my-profile-title-small">{t('perun.my_profile.max_file_size')}</p>
                    </div>
                    <button type="button" className="my-profile-remove my-profile-password" onClick={() => setShowPasswordModal(true)}>
                        <SmallIcon name="IconKey" /> <span>{t('perun.my_profile.change_password')}</span>
                    </button>
                </div>
                <div className="my-profile-details">
                    <div className="my-profile-edit">
                        <h2 className="my-profile-title-large">{t('perun.my_profile.edit_profile')}</h2>
                    </div>
                    <GenericForm
                        params="READ_URL"
                        key="MY_PROFILE_FORM"
                        id="MY_PROFILE_FORM"
                        method={`/ReactElements/getTableJSONSchema/${props.svSession}/SVAROG_USERS`}
                        uiSchemaConfigMethod={`/WsAdminConsole/getUsersTableUISchema/${props.svSession}`}
                        tableFormDataMethod={`/ReactElements/getTableFormData/${props.svSession}/${props.userInfo.userObjectId || 0}/SVAROG_USERS`}
                        addSaveFunction={handleEditProfile}
                        hideBtns="closeAndDelete"
                        className="hide-all-form-legends my-profile-form"
                        helpSectionId='SVAROG_USERS'
                        templates={profileTemplates}
                        noValidate={true}
                    />
                </div>
            </div>
            {showPasswordModal && (
                <PasswordDialog username={username} svSession={props.svSession} onHide={() => setShowPasswordModal(false)} />
            )}
        </div>
    );
};

const mapStateToProps = (state) => ({
    svSession: state.security.svSession,
    userInfo: state.userInfo,
    profileForm: state.MY_PROFILE_FORM,
});

export default connect(mapStateToProps)(MyProfile);
