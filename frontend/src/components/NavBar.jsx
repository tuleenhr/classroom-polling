import React, { useState } from 'react'
import { userAuth } from "./AuthContext";

const NavBar = () => {
    const { isLoggedIn } = userAuth();
    const [isMenuOpen, setIsMenuOpen] = useState(false); // Mobile state

    return (
        <>
            {/* Hamburger Button */}
            <button className="menu-toggle" onClick={() => setIsMenuOpen(!isMenuOpen)}>
                <i className={`fi ${isMenuOpen ? 'fi-rr-cross' : 'fi-rr-menu-burger'}`}></i>
            </button>

            {/* Match class to CSS: .side-bar */}
            <div className={`side-bar ${isMenuOpen ? 'open' : ''}`}>
                <ul>
                    {!isLoggedIn &&
                    <li>
                        <a href="/login"><i className="fi fi-rr-sign-in-alt"></i> Login</a>
                    </li>}
                    {isLoggedIn &&
                    <li>
                        <a href="/teacher"><i className="fi fi-rr-apps"></i> Dashboard</a>
                    </li>}
                    {isLoggedIn &&
                    <li>
                        <a href="/my-responses"><i className="fi fi-rr-list"></i> Responses</a>
                    </li>}
                    <li>
                        <a href="/join"><i className="fi fi-rr-users-alt"></i> Join Session</a>
                    </li>
                    {isLoggedIn &&
                    <li>
                        <a href="/account"><i className="fi fi-rr-settings"></i> Account </a>
                    </li>}
                </ul>
            </div>
        </>
    )
}
export default NavBar