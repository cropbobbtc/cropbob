import { ABIDataTypes, BitcoinAbiTypes, OP_NET_ABI } from 'opnet';

export const CropBobGameEvents = [];

export const CropBobGameAbi = [
    {
        name: 'transferMinting',
        inputs: [{ name: 'newGame', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'saveState',
        inputs: [
            { name: 'slot1', type: ABIDataTypes.UINT256 },
            { name: 'slot2', type: ABIDataTypes.UINT256 },
            { name: 'slot3', type: ABIDataTypes.UINT256 },
            { name: 'slot4', type: ABIDataTypes.UINT256 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'getState',
        inputs: [{ name: 'player', type: ABIDataTypes.ADDRESS }],
        outputs: [
            { name: 'slot1', type: ABIDataTypes.UINT256 },
            { name: 'slot2', type: ABIDataTypes.UINT256 },
            { name: 'slot3', type: ABIDataTypes.UINT256 },
            { name: 'slot4', type: ABIDataTypes.UINT256 },
            { name: 'slot5', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'waterAll',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'harvestAll',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'sleep',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'plantSeed',
        inputs: [
            { name: 'plotIndex', type: ABIDataTypes.UINT8 },
            { name: 'cropType', type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'plantSeeds',
        inputs: [
            { name: 'count', type: ABIDataTypes.UINT8 },
            { name: 'seeds1', type: ABIDataTypes.UINT256 },
            { name: 'seeds2', type: ABIDataTypes.UINT256 },
            { name: 'seeds3', type: ABIDataTypes.UINT256 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'removeDead',
        inputs: [{ name: 'plotIndex', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'sellCrops',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'upgradeFarm',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buySkillPoint',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'spendSkillPoint',
        inputs: [
            { name: 'treeIdx', type: ABIDataTypes.UINT8 },
            { name: 'nodeIdx', type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyGear',
        inputs: [
            { name: 'slotIdx', type: ABIDataTypes.UINT8 },
            { name: 'tierIdx', type: ABIDataTypes.UINT8 },
        ],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'lockVault',
        inputs: [{ name: 'vaultIdx', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'claimVault',
        inputs: [{ name: 'vaultIdx', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyAutoWater',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyYieldBoost',
        inputs: [],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'buyAutoPlant',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'setAutoPlantCrop',
        inputs: [{ name: 'cropType', type: ABIDataTypes.UINT8 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'withdrawGold',
        inputs: [{ name: 'amount', type: ABIDataTypes.UINT256 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'depositGold',
        inputs: [{ name: 'amount', type: ABIDataTypes.UINT256 }],
        outputs: [{ name: 'success', type: ABIDataTypes.BOOL }],
        type: BitcoinAbiTypes.Function,
    },
    ...CropBobGameEvents,
    ...OP_NET_ABI,
];

export default CropBobGameAbi;
