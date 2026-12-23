import React, { Suspense, useState } from 'react';
import { Router as ReactRouter, Switch, Redirect, Route } from 'react-router-dom';
import { createHashHistory } from 'history';
import { Loading, Footer, HomeMenu } from '../components/ComponentsIndex';
import { connect } from 'react-redux';
import NotFound from '../components/NotFound/NotFound';

const Routes = (props) => {
    // Made once: Router keeps the history it was first given and warns on every render that brings another.
    const [history] = useState(() => createHashHistory({ basename: '/' }))
    return (
        <ReactRouter history={history} >
            <Suspense fallback={<Loading />}>
                {props.fetchingRoutes ? <Loading /> : (
                    <React.Fragment>
                        <HomeMenu />
                        <Switch>
                            <Redirect exact from='/' to='/home/login' />
                            {Object.values(props.routes).map(route => route)}
                            <Route component={NotFound} />
                        </Switch>
                        <Footer />
                    </React.Fragment>
                )}
            </Suspense>
        </ReactRouter>
    )
}

const mapStateToProps = (state) => ({
    routes: state.routes,
    fetchingRoutes: state.routes.loading,
})

export default connect(mapStateToProps)(Routes);