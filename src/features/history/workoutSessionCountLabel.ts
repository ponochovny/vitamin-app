const workoutSessionPluralRules = new Intl.PluralRules('uk-UA')

export function workoutSessionCountLabel(count: number): string {
	const category = workoutSessionPluralRules.select(count)
	if (category === 'one') return 'сесія'
	if (category === 'few') return 'сесії'
	return 'сесій'
}
