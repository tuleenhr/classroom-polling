import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react'
import { AuthCheck } from '../../src/components/AuthContext';
import AppRoutes from '../../src/AppRoutes'

export const renderWithRouter = (route = '/') => {
    vi.resetModules();

    return render(
        <AuthCheck>
            <MemoryRouter initialEntries={[route]}>
                <AppRoutes />
            </MemoryRouter>
        </AuthCheck>
    );
};