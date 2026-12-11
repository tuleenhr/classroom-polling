import { BrowserRouter } from "react-router-dom"
import { AuthCheck } from "./components/AuthContext"
import AppRoutes from './AppRoutes';

export default function App() {
return (
    <>
        <AuthCheck>
            <BrowserRouter>
                <AppRoutes/>
            </BrowserRouter>
        </AuthCheck>
    </>
);
}
