import React, { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { Link } from 'react-router-dom'
import { connect } from 'react-redux'
import { Icon } from "../../elements"
import { downloadFile, getServerOrigin } from '../../functions/utils';
import { alertUserResponse } from '../../elements'
import axios from 'axios';
import { createHashHistory } from 'history';
import NavbarHelp from './NavbarHelp'
import { buttonProps } from './buttonProps'
import { useNavDropdown } from './useNavDropdown'
import { LEGACY_NAITS, hasScreen } from '../Menus/moduleScreens'
const PerunNavbar = (props) => {
    const intl = useIntl()
    let hashHistory = createHashHistory();
    const userMenu = useNavDropdown()
    const burger = useNavDropdown()
    const [menuBurger, setMenuBurger] = useState([])
    const [img, setImg] = useState(undefined);
    const [tasksLength, setTasksLength] = useState(0)
    const tasksLabel = intl.formatMessage({ id: 'perun.navbar.tasks', defaultMessage: 'perun.navbar.tasks' })

    useEffect(() => {
        if (props.userInfo.avatar) {
            downloadFile(props.userInfo.avatar, props.svSession, setImg)
        }
    }, []);

    useEffect(() => {
        if (props.userInfo.avatar && props.userInfo.avatar.objectId) {
            downloadFile(props.userInfo.avatar, props.svSession, setImg)
        } else {
            setImg(undefined)
        }
    }, [props.userInfo])

    const toggleBurgerMenu = (event) => {
        if (!burger.open) {
            const bundles = JSON.parse(localStorage.getItem('bundleStorage')) || []
            setMenuBurger(bundles.filter(el => !el['cardHidden'] && hasScreen(el.id)))
        }
        burger.toggle(event)
    }

    useEffect(() => {
        if (props.renderTasks) {
            axios.get(window.server + `/WsControlProgram/getTaskCountByResponsibleVet/${props.svSession}`).then(res => {
                if (res?.data?.data?.count && res?.data?.data?.count > 0) {
                    setTasksLength(res?.data?.data?.count)
                }
            }).catch(err => {
                console.error(err)
                alertUserResponse({ response: err })
            })
        }
    }, [props.renderTasks]);

    return (
        <>
            <div className='perun-navbar'>
                <div className='nav-title-start'>
                    <Link to='/main' className='nav-icon' title='Home'>
                        {<Icon name="IconHome" />}
                    </Link>
                    <div ref={burger.openerRef} className={`nav-icon-with-title ${burger.open && 'active'}`} title={intl.formatMessage({ id: 'perun.navbar.menu', defaultMessage: 'perun.navbar.menu' })} aria-expanded={burger.open} {...buttonProps(toggleBurgerMenu)}>
                        {<Icon name="IconCategory" />}
                        <p>{intl.formatMessage({ id: 'perun.navbar.menu', defaultMessage: 'perun.navbar.menu' })}</p>
                    </div>
                </div>
                <div className='nav-title'>
                    <p id='identificationScreen'></p>
                </div>
                <div className='nav-task-user'>
                    <NavbarHelp />
                    {props.renderTasks && (
                        <div className='nav-title-tasks' aria-label={tasksLength > 0 ? `${tasksLabel}: ${tasksLength}` : tasksLabel} {...buttonProps(() => {
                            hashHistory.push('/main/control-programs/user-controls/')
                        })}>
                            {<Icon name="IconCards" />}
                            {tasksLength > 0 && <p className='nav-tasks-length'>{tasksLength}</p>}
                        </div>
                    )}
                    <div ref={userMenu.openerRef} className={`nav-title-end ${userMenu.open && 'active'}`} aria-expanded={userMenu.open} {...buttonProps(userMenu.toggle)}>
                        <div className='nav-icon-with-title'>
                            {img ? <img className="my-profile-icon-avatar" src={img} alt="User Avatar" /> : <Icon name="IconUser" />} <p>{props.userInfo.username}</p> </div>
                        <div className='perun-navbar-arrow'>{<Icon name="IconChevronDown" />}</div>
                    </div>
                </div>
                {userMenu.open && (
                    <div ref={userMenu.panelRef} className='nav-options'>
                        <div className='nav-option no-event'>
                            <p>{intl.formatMessage({ id: 'perun.navbar.usergr', defaultMessage: 'perun.navbar.usergr' })}</p>
                            <p>{props.userInfo?.defaultUserGroup?.groupName}</p>
                        </div>
                        {props?.languageOptions && props?.languageOptions.map(lang => (
                            <div key={lang.locale} className={`nav-option ${props?.activeLanguage == lang?.language && 'nav-active-lang'}`} {...buttonProps(() => { props.changeLang(lang.locale, lang.language); userMenu.close() })}>
                                <p>{lang.label}</p>
                            </div>
                        ))}
                        <Link className='nav-option' to='/main/my-profile' onClick={userMenu.close} title={intl.formatMessage({ id: 'perun.navbar.edit', defaultMessage: 'perun.navbar.edit' })}>
                            {<Icon name='IconEdit' />}
                            <p>{intl.formatMessage({ id: 'perun.navbar.edit', defaultMessage: 'perun.navbar.edit' })}</p>
                        </Link>
                        <div className='nav-option' title={intl.formatMessage({ id: 'perun.navbar.logout', defaultMessage: 'perun.navbar.logout' })} {...buttonProps(() => { props.logout(); userMenu.close() })}>
                            {<Icon name="IconLogout" />}
                            <p>{intl.formatMessage({ id: 'perun.navbar.logout', defaultMessage: 'perun.navbar.logout' })}</p>
                        </div>
                    </div>
                )}
            </div>
            {burger.open && (
                <div ref={burger.panelRef} className='nav-burger-menu'>
                    {menuBurger.map(el => {
                        const link = { className: 'nav-burger-option', onClick: burger.close }
                        const content = (
                            <>
                                <div className='nav-burger-img'>
                                    <img src={`${getServerOrigin()}${el.imgPath}`} />
                                </div>
                                <p>{el.title}</p>
                            </>
                        )
                        return el.id === LEGACY_NAITS
                            ? <a key={el.id} href={`${window.location.origin}/naits/index.html`} {...link}>{content}</a>
                            : <Link key={el.id} to={`/main/${el.id}`} {...link}>{content}</Link>
                    })}
                </div>
            )}
        </>
    );
};

const mapStateToProps = (state) => ({
    svSession: state.security.svSession,
    userInfo: state.userInfo
})

export default connect(mapStateToProps)(PerunNavbar)
