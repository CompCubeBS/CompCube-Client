// mirrors DivisionManager in the c# server so the site shows the same division as the game

export type DivisionName =
	| 'Iron'
	| 'Bronze'
	| 'Silver'
	| 'Gold'
	| 'Platinum'
	| 'Diamond'
	| 'Iridescent'
	| 'Luminal'
	| 'Superluminal';

export interface DivisionInfo {
	division: DivisionName;
	subDivision: number;
	color: string;
	glow: boolean;
}

interface DivisionRange {
	name: DivisionName;
	min: number;
	max: number;
	// the server subtracts these offsets, kept as is for parity
	offset: number;
	span: number;
	color: string;
	glow: boolean;
}

const RANGES: DivisionRange[] = [
	{ name: 'Iron', min: 0, max: 999, offset: 0, span: 1000, color: '#E4E4E6', glow: false },
	{ name: 'Bronze', min: 1000, max: 1999, offset: 1000, span: 1000, color: '#CE8946', glow: false },
	{ name: 'Silver', min: 2000, max: 2999, offset: 2000, span: 1000, color: '#C4C4C4', glow: false },
	{ name: 'Gold', min: 3000, max: 3999, offset: 3000, span: 1000, color: '#EFBF04', glow: false },
	{ name: 'Platinum', min: 4000, max: 4999, offset: 5000, span: 1000, color: '#D9D9D9', glow: false },
	{ name: 'Diamond', min: 5000, max: 6499, offset: 4000, span: 1500, color: '#4EE2EC', glow: false },
	{ name: 'Iridescent', min: 6500, max: 7999, offset: 6500, span: 1500, color: '#50C878', glow: false },
	{ name: 'Luminal', min: 8000, max: 9999, offset: 8000, span: 2000, color: '#950606', glow: false }
];

function subDivision(value: number, span: number): number {
	if (value === 0 || span === 0) {
		return 1;
	}

	const result = Math.trunc((value / span) * 4) + 1;

	return Math.min(4, Math.max(1, result));
}

export function divisionFromMmr(mmr: number): DivisionInfo {
	if (mmr >= 10000) {
		return { division: 'Superluminal', subDivision: 1, color: '#950606', glow: true };
	}

	const range = RANGES.find((entry) => mmr >= entry.min && mmr <= entry.max) ?? RANGES[0]!;

	return {
		division: range.name,
		subDivision: subDivision(mmr - range.offset, range.span),
		color: range.color,
		glow: range.glow
	};
}
