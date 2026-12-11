import React, { useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import './QRScanner.css';

const QRScanner = ({ onScanSuccess, onClose }) => {
    useEffect(() => {
        const scanner = new Html5QrcodeScanner("reader", {
            fps: 10,
            qrbox: { width: 250, height: 250 },
        });

        scanner.render(onScanSuccess, () => {
            // Scanning...
        });

        return () => scanner.clear().catch(e => console.error(e));
    }, [onScanSuccess]);

    return (
        <div className="qr-scanner-overlay">
            <div className="qr-scanner-modal">
                <h2 className="qr-scanner-title">Scan QR Code</h2>
                <div id="reader" className="qr-scanner-reader"></div>
                <button 
                    onClick={onClose}
                    className="qr-scanner-close"
                >
                    Close Camera
                </button>
            </div>
        </div>
    );
};

export default QRScanner;