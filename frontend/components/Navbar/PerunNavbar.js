import React, { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { Link, useLocation } from 'react-router-dom'
import { connect } from 'react-redux'
import { Icon } from "../../elements"
import { downloadFile, getServerOrigin } from '../../functions/utils';
import { alertUserResponse } from '../../elements'
import axios from 'axios';
import { createHashHistory } from 'history';
import NavbarHelp from './NavbarHelp'
import { buttonProps } from './buttonProps'
import { useNavDropdown } from './useNavDropdown'
import { useModuleHome } from '../../functions/moduleHome'
import { moduleIdFromPath } from '../../elements/guides/routeGuides'
import ModuleLink from '../Menus/ModuleLink'
import { menuModules } from '../Menus/moduleScreens'
const PerunNavbar = (props) => {
    const intl = useIntl()
    let hashHistory = createHashHistory();
    const userMenu = useNavDropdown()
    const burger = useNavDropdown()
    const [menuBurger, setMenuBurger] = useState([])
    const [img, setImg] = useState(undefined);
    const [tasksLength, setTasksLength] = useState(0)
    const home = useModuleHome()
    const { pathname } = useLocation()
    const currentId = moduleIdFromPath(pathname)
    // The title opens the list of modules when there is another one to go to; the main screen shows them itself.
    const isSwitcher = Boolean(home && currentId && menuModules().some(el => el.id !== currentId))
    const menuLabel = intl.formatMessage({ id: 'perun.navbar.menu', defaultMessage: 'perun.navbar.menu' })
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
        if (!burger.open) setMenuBurger(menuModules())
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
            <div className={`perun-navbar ${home ? 'with-switcher' : ''}`}>
                <div className='nav-title-start'>
                    <Link to='/main' className='nav-icon' title='Home'>
                        {<Icon name="IconHome" />}
                    </Link>
                    {!home && (
                        <div ref={burger.openerRef} className={`nav-icon-with-title ${burger.open && 'active'}`} title={menuLabel} aria-expanded={burger.open} {...buttonProps(toggleBurgerMenu)}>
                            {<Icon name="IconCategory" />}
                            <p>{menuLabel}</p>
                        </div>
                    )}
                </div>
                {/* One element in every case: the screens write their title into the paragraph themselves. */}
                <div className={`nav-title ${isSwitcher && burger.open ? 'active' : ''}`} {...(isSwitcher && { ref: burger.openerRef, title: menuLabel, 'aria-expanded': burger.open, ...buttonProps(toggleBurgerMenu) })}>
                    <p id='identificationScreen'></p>
                    {isSwitcher && <Icon name='IconChevronDown' />}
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
                    {home && props?.languageOptions?.length > 1 && (
                        <div className='nav-languages' role='group' aria-label={intl.formatMessage({ id: 'perun.admin_console.language', defaultMessage: 'perun.admin_console.language' })}>
                            {props.languageOptions.map(lang => (
                                <div key={lang.locale} className={`nav-language ${props.activeLanguage === lang.language ? 'active' : ''}`} aria-pressed={props.activeLanguage === lang.language} {...buttonProps(() => lang.language !== props.activeLanguage && props.changeLang(lang.locale, lang.language))}>
                                    {lang.label}
                                </div>
                            ))}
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
                            {home && <p className='nav-option-username'>{props.userInfo.username}</p>}
                            <p>{intl.formatMessage({ id: 'perun.navbar.usergr', defaultMessage: 'perun.navbar.usergr' })}</p>
                            <p>{props.userInfo?.defaultUserGroup?.groupName}</p>
                        </div>
                        {props?.languageOptions && props?.languageOptions.map(lang => (
                            <div key={lang.locale} className={`nav-option nav-option-language ${props?.activeLanguage == lang?.language && 'nav-active-lang'}`} {...buttonProps(() => { props.changeLang(lang.locale, lang.language); userMenu.close() })}>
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
                <div ref={burger.panelRef} className={`nav-burger-menu ${home ? 'nav-module-list' : ''}`}>
                    {menuBurger.map(el => {
                        const isCurrent = Boolean(home) && el.id === currentId
                        return (
                            <ModuleLink key={el.id} moduleId={el.id} className='nav-burger-option' aria-current={isCurrent ? 'page' : undefined} onClick={burger.close}>
                                <div className='nav-burger-img'>
                                    <img src={`${getServerOrigin()}${el.imgPath}`} />
                                </div>
                                <p>{el.title}</p>
                                {isCurrent && <Icon name='IconCheck' />}
                            </ModuleLink>
                        )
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
