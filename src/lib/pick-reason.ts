import { m } from '$lib/paraglide/messages';
import { getLocale } from '$lib/paraglide/runtime';
import type { DaySummary } from '$lib/weather';

/** A plain reason for a pick, built only from its numbers: wind, rain and closures. */
export function pickReason(
	summary: DaySummary | null,
	incidents: number,
	blocked: boolean
): string {
	const nf = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 0 });
	const nf1 = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 });
	const parts: string[] = [];
	if (summary) {
		parts.push(m.pick_wind({ kmh: nf.format(summary.windKmh) }));
		parts.push(
			summary.precipMm < 0.2 ? m.pick_dry() : m.pick_rain({ mm: nf1.format(summary.precipMm) })
		);
	} else parts.push(m.pick_no_forecast());
	parts.push(
		blocked
			? m.pick_blocked()
			: incidents === 0
				? m.pick_no_incidents()
				: incidents === 1
					? m.pick_incidents_one()
					: m.pick_incidents_other({ count: incidents })
	);
	return parts.join(' · ');
}
