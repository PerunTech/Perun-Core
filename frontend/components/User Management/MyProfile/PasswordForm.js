import React, { createContext, useContext, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { GenericForm, Loading } from '../../../client';
import { strcmp } from '../../../model/utils';
import md5 from 'md5';
import { alertUserResponse, Icon } from '../../../elements';
import HelpFieldTemplate from '../../../elements/fieldHelp/HelpFieldTemplate';
import axios from 'axios';

// By context, since rjsf does not redraw its widgets for a changed prop that is not form data.
const MismatchContext = createContext({ mismatch: false, clearMismatch: () => {} });

const PasswordWidget = ({ id, value, onChange, required, options }) => {
    const intl = useIntl();
    const fmt = (id) => intl.formatMessage({ id, defaultMessage: id });
    const [visible, setVisible] = useState(false);
    const { mismatch, clearMismatch } = useContext(MismatchContext);
    const wrong = mismatch && id.endsWith('confUserPassword');
    const errorId = `${id}_mismatch`;
    return (
        <>
            <div className='my-profile-password-widget'>
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    value={value || ''}
                    required={required}
                    autoComplete={options.autocomplete}
                    aria-invalid={wrong || undefined}
                    aria-describedby={wrong ? errorId : undefined}
                    onChange={(e) => {
                        clearMismatch();
                        onChange(e.target.value || undefined);
                    }}
                    className='my-profile-password-input'
                />
                <button
                    type='button'
                    className='my-profile-toggle-visibility'
                    aria-label={fmt(visible ? 'perun.my_profile.hide_password' : 'perun.my_profile.show_password')}
                    onClick={() => setVisible(!visible)}
                >
                    {visible ? <Icon name='IconEyeOff' /> : <Icon name='IconEye' />}
                </button>
            </div>
            {wrong && <p id={errorId} role='alert' className='dont-match'>{fmt('perun.my_profile.password_dont')}</p>}
        </>
    );
};

// The deployments' sheets show these fields last to first. The inline direction, and each field's own order, undo that.
const FieldsInOrder = ({ idSchema, title, properties }) => (
    <fieldset id={idSchema.$id} style={{ flexDirection: 'column' }}>
        {title && <legend id={`${idSchema.$id}__title`}>{title}</legend>}
        {properties.map(property => property.content)}
    </fieldset>
);

const widgets = { passwordWidget: PasswordWidget };
const templates = { FieldTemplate: HelpFieldTemplate, ObjectFieldTemplate: FieldsInOrder };
const NO_DATA = {};

const field = (name, order, autocomplete) => ({
    'ui:widget': 'passwordWidget',
    'ui:helpCode': `perun.my_profile.form.${name}.help`,
    'ui:style': { order },
    'ui:options': { autocomplete },
});

// With isNewUser the passwords go to onSave; otherwise they are sent here and onClose closes the dialog.
const PasswordForm = ({ isNewUser, svSession, username, onSave, onClose }) => {
    const intl = useIntl();
    const fmt = (id) => intl.formatMessage({ id, defaultMessage: id });

    const [mismatch, setMismatch] = useState(false);
    const [sending, setSending] = useState(false);
    const mismatchState = useMemo(() => ({ mismatch, clearMismatch: () => setMismatch(false) }), [mismatch]);

    const schema = {
        title: isNewUser ? fmt('perun.my_profile.set_user_password') : undefined,
        type: 'object',
        properties: {
            ...(!isNewUser && { oldPassword: { type: 'string', title: fmt('perun.my_profile.old_password') } }),
            userPassword: { type: 'string', title: fmt(isNewUser ? 'perun.my_profile.password' : 'perun.my_profile.new_password') },
            confUserPassword: { type: 'string', title: fmt(isNewUser ? 'perun.my_profile.confirm_password' : 'perun.my_profile.confirm_new_password') },
        },
        required: [...(!isNewUser ? ['oldPassword'] : []), 'userPassword', 'confUserPassword'],
    };

    const uiSchema = {
        ...(!isNewUser && { oldPassword: field('oldPassword', 1, 'current-password') }),
        userPassword: field('userPassword', 2, 'new-password'),
        confUserPassword: field('confUserPassword', 3, 'new-password'),
    };

    const handleSubmit = ({ formData }) => {
        if (!strcmp(formData.confUserPassword, formData.userPassword)) {
            setMismatch(true);
            return;
        }

        if (isNewUser) {
            onSave(formData);
            return;
        }

        const data = {
            ...formData,
            userName: username,
            userPassword: md5(formData.userPassword).toUpperCase(),
            confUserPassword: md5(formData.confUserPassword).toUpperCase(),
            oldPassword: md5(formData.oldPassword).toUpperCase(),
        };

        setSending(true);
        axios.post(
            `${window.server}/WsAdminConsole/changePassword/${svSession}`,
            JSON.stringify(data),
            { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
        )
            .then(res => {
                alertUserResponse({ response: res });
                if (res?.data?.type?.toLowerCase() !== 'error') onClose();
            })
            .catch(err => alertUserResponse({ response: err, type: 'error' }))
            .finally(() => setSending(false));
    };

    return (
        <MismatchContext.Provider value={mismatchState}>
            {sending && <Loading />}
            <GenericForm
                params='FORM_DATA'
                className={`my-profile-change-password${isNewUser ? ' add-user-password-form' : ''}`}
                key='PASSWORD_FORM'
                id='PASSWORD_FORM'
                method={schema}
                uiSchemaConfigMethod={uiSchema}
                tableFormDataMethod={NO_DATA}
                additionalWidgets={widgets}
                templates={templates}
                addSaveFunction={handleSubmit}
                hideBtns='closeAndDelete'
                addCustomFunction={isNewUser ? undefined : onClose}
                addCustomButtonName={fmt('perun.my_profile.cancel')}
                // The default save path leaves its loading overlay up, which blocks a retry.
                customSave
                customSaveButtonName={fmt(isNewUser ? 'perun.adminConsole.save' : 'perun.my_profile.change_password')}
            />
        </MismatchContext.Provider>
    );
};

export default PasswordForm;
