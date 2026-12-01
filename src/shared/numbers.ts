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

export function formatDrinkVolume(volumeMl: number): string {
	return volumeMl >= 1000 && Number.isInteger(volumeMl / 100)
		? `${formatNumber(volumeMl / 1000)} л`
		: `${formatNumber(volumeMl)} мл`
}

export function parseDecimalInput(value: string): number {
	const normalized = value.trim().replace(',', '.')
	if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return Number.NaN
	return Number(normalized)
}
