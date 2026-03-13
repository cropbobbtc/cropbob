import { useState } from 'react';
import { useWalletConnect, WalletConnectProvider } from '@btc-vision/walletconnect';
import { TransactionFactory } from '@btc-vision/transaction';
import { JSONRpcProvider } from 'opnet';
import { networks } from '@btc-vision/bitcoin';

// Wrap the inner component so we can use the hook
export default function DeployPage() {
    return (
        <WalletConnectProvider theme="dark">
            <DeployInner />
        </WalletConnectProvider>
    );
}

function DeployInner() {
    const {
        walletAddress,
        network,
        provider: walletProvider,
        openConnectModal,
        disconnect,
    } = useWalletConnect();

    const [status, setStatus] = useState<string>('');
    const [contractAddress, setContractAddress] = useState<string>('');
    const [txid, setTxid] = useState<string>('');
    const [deploying, setDeploying] = useState(false);

    const isConnected = Boolean(walletAddress);

    async function deploy() {
        if (!walletAddress || !walletProvider) {
            setStatus('Connect your wallet first.');
            return;
        }

        setDeploying(true);
        setStatus('Fetching WASM...');

        try {
            // 1. Load the WASM bytes
            const resp = await fetch('/CropBobGame.wasm');
            if (!resp.ok) throw new Error('Failed to load CropBobGame.wasm');
            const buf = await resp.arrayBuffer();
            const wasmBytes = new Uint8Array(buf);

            setStatus('Fetching your UTXOs...');

            // 2. Get UTXOs (top 5 by value)
            const net = network ?? networks.opnetTestnet;
            const rpcUrl =
                net === networks.bitcoin
                    ? 'https://mainnet.opnet.org'
                    : 'https://testnet.opnet.org';

            const provider = new JSONRpcProvider({ url: rpcUrl, network: net });

            const allUtxos = await provider.utxoManager.getUTXOs({
                address: walletAddress,
                optimize: true,
                filterSpentUTXOs: true,
                mergePendingUTXOs: true,
            });

            // Sort descending by value, take top 5
            const utxos = [...allUtxos]
                .sort((a, b) => Number(BigInt(b.value) - BigInt(a.value)))
                .slice(0, 5);

            if (utxos.length === 0) {
                throw new Error(
                    'No UTXOs found. Make sure your wallet has testnet BTC. Get some from the faucet in the OPNet Discord.',
                );
            }

            setStatus(`Found ${utxos.length} UTXOs. Building deployment transaction...`);

            // 3. Sign & build the two deployment transactions
            // (OP_WALLET detects signer automatically — no private key needed)
            const factory = new TransactionFactory();
            const result = await factory.signDeployment({
                network: net,
                bytecode: wasmBytes,
                calldata: new Uint8Array(0),
                utxos,
                from: walletAddress,
                feeRate: 10,
                priorityFee: 1000n,
                gasSatFee: 10_000n,
            } as unknown as Parameters<typeof factory.signDeployment>[0]);

            const [fundingHex, deployHex] = result.transaction;
            const addr = result.contractAddress;

            setStatus('Broadcasting funding transaction...');
            const fundResult = await provider.sendRawTransaction(fundingHex, false);
            if (!fundResult.success) {
                throw new Error(`Funding TX failed: ${fundResult.error ?? 'unknown error'}`);
            }

            setStatus('Waiting 3 seconds before deploy TX...');
            await new Promise<void>((r) => setTimeout(r, 3000));

            setStatus('Broadcasting deploy transaction...');
            const deployResult = await provider.sendRawTransaction(deployHex, false);
            if (!deployResult.success) {
                throw new Error(`Deploy TX failed: ${deployResult.error ?? 'unknown error'}`);
            }

            const deployTxid = deployResult.result ?? '';
            setContractAddress(addr);
            setTxid(deployTxid);
            setStatus('SUCCESS! Contract deployed.');
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            setStatus(`Error: ${msg}`);
        } finally {
            setDeploying(false);
        }
    }

    return (
        <div
            style={{
                minHeight: '100vh',
                background: '#1a1a2e',
                color: '#eee',
                fontFamily: 'monospace',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
            }}
        >
            <h1 style={{ color: '#4fc3f7', marginBottom: 8 }}>CropBob Contract Deployer</h1>
            <p style={{ color: '#aaa', marginBottom: 32, textAlign: 'center', maxWidth: 480 }}>
                This page deploys <strong>CropBobGame.wasm</strong> to OPNet. Make sure you are on{' '}
                <strong>Testnet</strong> in OP_WALLET and have some testnet BTC.
            </p>

            {!isConnected ? (
                <button
                    onClick={openConnectModal}
                    style={{
                        background: '#4fc3f7',
                        color: '#000',
                        border: 'none',
                        padding: '12px 28px',
                        borderRadius: 8,
                        fontSize: 16,
                        cursor: 'pointer',
                        fontWeight: 700,
                    }}
                >
                    Connect OP_WALLET
                </button>
            ) : (
                <div style={{ textAlign: 'center' }}>
                    <p style={{ color: '#81c784', marginBottom: 8 }}>
                        Connected: <code>{walletAddress}</code>
                    </p>
                    <p style={{ color: '#aaa', fontSize: 13, marginBottom: 24 }}>
                        Network: {network === networks.bitcoin ? 'Mainnet' : 'Testnet'}
                    </p>

                    <button
                        onClick={deploy}
                        disabled={deploying}
                        style={{
                            background: deploying ? '#555' : '#66bb6a',
                            color: '#000',
                            border: 'none',
                            padding: '12px 28px',
                            borderRadius: 8,
                            fontSize: 16,
                            cursor: deploying ? 'not-allowed' : 'pointer',
                            fontWeight: 700,
                            marginRight: 12,
                        }}
                    >
                        {deploying ? 'Deploying...' : 'Deploy CropBobGame'}
                    </button>

                    <button
                        onClick={disconnect}
                        style={{
                            background: 'transparent',
                            color: '#aaa',
                            border: '1px solid #555',
                            padding: '12px 20px',
                            borderRadius: 8,
                            fontSize: 14,
                            cursor: 'pointer',
                        }}
                    >
                        Disconnect
                    </button>
                </div>
            )}

            {status && (
                <div
                    style={{
                        marginTop: 28,
                        padding: '16px 24px',
                        background: '#0d1117',
                        borderRadius: 8,
                        maxWidth: 560,
                        width: '100%',
                        border: `1px solid ${status.startsWith('Error') ? '#ef5350' : '#333'}`,
                    }}
                >
                    <p
                        style={{
                            color: status.startsWith('Error')
                                ? '#ef5350'
                                : status === 'SUCCESS! Contract deployed.'
                                  ? '#81c784'
                                  : '#4fc3f7',
                            margin: 0,
                            wordBreak: 'break-all',
                        }}
                    >
                        {status}
                    </p>
                </div>
            )}

            {contractAddress && (
                <div
                    style={{
                        marginTop: 20,
                        padding: '20px 24px',
                        background: '#0d2818',
                        borderRadius: 8,
                        maxWidth: 560,
                        width: '100%',
                        border: '1px solid #388e3c',
                    }}
                >
                    <h3 style={{ color: '#81c784', marginTop: 0 }}>Deployment Complete!</h3>
                    <p style={{ color: '#aaa', margin: '4px 0' }}>
                        <strong style={{ color: '#eee' }}>Contract Address:</strong>
                        <br />
                        <code style={{ color: '#4fc3f7', wordBreak: 'break-all' }}>
                            {contractAddress}
                        </code>
                    </p>
                    {txid && (
                        <p style={{ color: '#aaa', margin: '12px 0 4px' }}>
                            <strong style={{ color: '#eee' }}>Deploy TX:</strong>
                            <br />
                            <code style={{ color: '#ffb74d', wordBreak: 'break-all' }}>{txid}</code>
                        </p>
                    )}
                    <div
                        style={{
                            marginTop: 20,
                            padding: 16,
                            background: '#1a1a1a',
                            borderRadius: 6,
                            border: '1px solid #555',
                        }}
                    >
                        <p style={{ color: '#fff', margin: '0 0 8px', fontWeight: 700 }}>
                            Next step:
                        </p>
                        <p style={{ color: '#ccc', margin: 0, fontSize: 13 }}>
                            Open{' '}
                            <code>
                                frontend/src/cropBobContract.ts
                            </code>{' '}
                            and replace the placeholder address with:
                            <br />
                            <br />
                            <code style={{ color: '#4fc3f7' }}>{contractAddress}</code>
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
