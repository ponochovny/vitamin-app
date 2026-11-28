const numberFormatter = new Intl.NumberFormat('uk-UA', {
	maximumFractionDigits: 1,
})

export function formatNumber(value: number): string {
	return numberFormatter.format(value)
}

export function parseDecimalInput(value: string): number {
	const normalized = value.trim().replace(',', '.')
	if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return Number.NaN
	return Number(normalized)
}
