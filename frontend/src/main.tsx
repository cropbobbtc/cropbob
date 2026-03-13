import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WalletConnectProvider } from '@btc-vision/walletconnect';
import CropBob from './CropBob';
import DeployPage from './Deploy';
import './index.css';

// Simple route: /deploy shows the deployer, everything else shows the game
const isDeployRoute = window.location.pathname === '/deploy';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        {isDeployRoute ? (
            <DeployPage />
        ) : (
            <WalletConnectProvider theme="dark">
                <CropBob />
            </WalletConnectProvider>
        )}
    </StrictMode>,
);
