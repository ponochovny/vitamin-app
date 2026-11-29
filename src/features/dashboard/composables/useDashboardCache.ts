import type { DashboardSnapshot } from '../api/dashboardData'

const DASHBOARD_CACHE_TTL_MS = 5 * 60 * 1000

export function useDashboardCache() {
	const cache = useState<Record<string, DashboardSnapshot>>(
		'dashboard-cache',
		() => ({}),
	)

	function key(userId: string, date: string) {
		return `${userId}:${date}`
	}

	function get(userId: string, date: string) {
		const snapshot = cache.value[key(userId, date)]
		return snapshot && Date.now() - snapshot.cachedAt < DASHBOARD_CACHE_TTL_MS
			? snapshot
			: null
	}

	function set(
		userId: string,
		date: string,
		snapshot: Omit<DashboardSnapshot, 'cachedAt'>,
	) {
		cache.value = {
			...cache.value,
			[key(userId, date)]: { ...snapshot, cachedAt: Date.now() },
		}
	}

	function invalidate(userId: string, date: string) {
		const cacheKey = key(userId, date)
		const { [cacheKey]: _removed, ...remaining } = cache.value
		cache.value = remaining
	}

	return { get, set, invalidate }
}
