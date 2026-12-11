import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import React from 'react';
import QRScanner from '../src/components/QRScanner';
import { Html5QrcodeScanner } from 'html5-qrcode';

vi.mock('html5-qrcode', () => {
    const Html5QrcodeScanner = vi.fn();
    Html5QrcodeScanner.prototype.render = vi.fn();
    Html5QrcodeScanner.prototype.clear = vi.fn().mockResolvedValue();
    
    return { Html5QrcodeScanner };
});

describe('QRScanner Component', () => {
    const mockOnScanSuccess = vi.fn();
    const mockOnClose = vi.fn();

    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('renders the scanner modal and title', () => {
        render(<QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />);
        
        expect(screen.getByText('Scan QR Code')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /close camera/i })).toBeInTheDocument();
    });

    it('initializes the Html5QrcodeScanner on mount with correct config', () => {
        render(<QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />);
        
        expect(Html5QrcodeScanner).toHaveBeenCalledWith("reader", expect.objectContaining({
            fps: 10,
            qrbox: expect.objectContaining({ width: 250, height: 250 })
        }));
    });

    it('triggers onScanSuccess when a QR code is detected', () => {
        render(<QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />);
        
        const scannerInstance = Html5QrcodeScanner.mock.instances[0];
        const successCallback = scannerInstance.render.mock.calls[0][0];

        successCallback('ROOM_CODE_ABC');

        expect(mockOnScanSuccess).toHaveBeenCalledWith('ROOM_CODE_ABC');
    });

    it('executes the scanning progress callback (even if empty)', () => {
        render(<QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />);
        
        const scannerInstance = Html5QrcodeScanner.mock.instances[0];
        const progressCallback = scannerInstance.render.mock.calls[0][1];

        progressCallback();
        
        expect(true).toBe(true);
    });

    it('calls onClose when the close button is clicked', () => {
        render(<QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />);
        
        const closeButton = screen.getByText('Close Camera');
        fireEvent.click(closeButton);

        expect(mockOnClose).toHaveBeenCalled();
    });

    it('clears the scanner and handles successful cleanup on unmount', () => {
        const { unmount } = render(
            <QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />
        );
        
        const scannerInstance = Html5QrcodeScanner.mock.instances[0];
        unmount();

        expect(scannerInstance.clear).toHaveBeenCalled();
    });

    it('logs an error to console if scanner cleanup fails', async () => {
        // Spy on console.error so it doesn't clutter the test output
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        
        const { unmount } = render(
            <QRScanner onScanSuccess={mockOnScanSuccess} onClose={mockOnClose} />
        );
        
        const scannerInstance = Html5QrcodeScanner.mock.instances[0];
        
        const mockError = new Error('Cleanup Failed');
        scannerInstance.clear.mockRejectedValue(mockError);

        unmount();

        await new Promise(resolve => setTimeout(resolve, 0));

        expect(consoleSpy).toHaveBeenCalledWith(mockError);
        consoleSpy.mockRestore();
    });
});