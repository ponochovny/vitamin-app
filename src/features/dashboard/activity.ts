export type ActivityKind = 'walk' | 'run' | 'strength' | 'yoga' | 'other'
export type ActivityLevel = 1 | 2 | 3 | 4 | 5

export type ActivityMeasurement =
	| { type: 'steps'; value: number }
	| { type: 'distanceKm'; value: number }

export interface ActivitySubmission {
	kind: ActivityKind
	level: ActivityLevel | null
	durationMinutes: number | null
	measurement: ActivityMeasurement | null
	entryDate: string
}
