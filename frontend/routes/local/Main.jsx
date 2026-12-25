import React, { lazy } from 'react';
import { Configurator } from '../../loadConfiguration';

const ModuleMenu = lazy(() => import('../../components/Menus/ModuleMenu'))
const Component = props => {
    return <Configurator key='ModuleMenuConfigurator' type='MODULE_MENU'>
        <ModuleMenu {...props} />
    </Configurator>
};

export const Main = {
    path: '/main',
    render: Component,
    isExact: true
};