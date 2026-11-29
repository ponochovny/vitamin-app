const numberFormatter = new Intl.NumberFormat('uk-UA', {
	maximumFractionDigits: 1,
})

const volumeFormatter = new Intl.NumberFormat('uk-UA', {
	maximumFractionDigits: 0,
})

export function formatNumber(value: number): string {
	return numberFormatter.format(value)
}

export function formatVolume(value: number): string {
	return volumeFormatter.format(value)
}

export function parseDecimalInput(value: string): number {
	const normalized = value.trim().replace(',', '.')
	if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return Number.NaN
	return Number(normalized)
}
