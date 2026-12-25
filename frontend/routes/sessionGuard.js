import React from 'react';
import { routeGuard } from './routeGuard';
import { svSessionRegxp } from '../model';
import Loading from '../components/Loading/Loading';

const SignedIn = routeGuard({
    redirectPath: '/',
    authenticatedSelector: state => svSessionRegxp(state.security.svSession),
    authenticatingSelector: state => state.security.isBusy,
    wrapperDisplayName: 'SignedIn',
    AuthenticatingComponent: Loading
})(({ children }) => children);

const needsSession = path => [path].flat().every(one => /^\/main(\/|$)/.test(one));

// A logout clears the session before the router leaves the screen. Still drawn, a screen fetches again
// without one, and the 401 alerts over the login page.
export const behindSession = (path, screen) => needsSession(path) ? <SignedIn>{screen}</SignedIn> : screen;
