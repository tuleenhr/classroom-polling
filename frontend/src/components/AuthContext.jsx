import { createContext, useContext, useState } from 'react';
import { REFRESH_TOKEN, ACCESS_TOKEN } from '../constants.js';

const AuthContext = createContext();
export function AuthCheck({ children }) {
    const [isLoggedIn, setIsLoggedIn] = useState(
        !!localStorage.getItem(REFRESH_TOKEN) && !!localStorage.getItem(ACCESS_TOKEN)
    );
    // Session state should be per-tab so teacher + student can be tested in separate tabs
    const [isHosting, setIsHosting] = useState(() => {
        const stored = sessionStorage.getItem('hostingSession') ?? localStorage.getItem('hostingSession')
        if (stored && !sessionStorage.getItem('hostingSession')) {
            sessionStorage.setItem('hostingSession', stored)
            localStorage.removeItem('hostingSession')
        }
        return !!stored
    });
    const [currSesh, setCurrSesh] = useState(() => {
        const stored = sessionStorage.getItem('currSesh') ?? localStorage.getItem('currSesh') ?? ''
        if (stored && !sessionStorage.getItem('currSesh')) {
            sessionStorage.setItem('currSesh', stored)
            localStorage.removeItem('currSesh')
        }
        return stored
    });

    const login = () => setIsLoggedIn(true);
    const logout = () => setIsLoggedIn(false);

    const host = () => {
        sessionStorage.setItem('hostingSession', 'true')
        setIsHosting(true);
    }
    const stopHosting = () => {
        sessionStorage.removeItem('hostingSession')
        setIsHosting(false);
    }

    const enterSesh = (session) => {
        sessionStorage.setItem('currSesh', session)
        setCurrSesh(session);
    }
    const leaveSesh = () => {
        sessionStorage.removeItem('currSesh')
        setCurrSesh('');

    }

    return (
    <AuthContext.Provider value={{isLoggedIn, isHosting, currSesh, logout, login, host, stopHosting, enterSesh, leaveSesh}}>
        {children}
    </AuthContext.Provider>
    );
}

export function userAuth() {
    return useContext(AuthContext);
}