<script lang="ts">
	import { weatherKind, type WeatherKind } from '$lib/weather';
	import { m } from '$lib/paraglide/messages';
	import Sun from '@lucide/svelte/icons/sun';
	import CloudSun from '@lucide/svelte/icons/cloud-sun';
	import Cloud from '@lucide/svelte/icons/cloud';
	import CloudFog from '@lucide/svelte/icons/cloud-fog';
	import CloudRain from '@lucide/svelte/icons/cloud-rain';
	import Snowflake from '@lucide/svelte/icons/snowflake';
	import CloudLightning from '@lucide/svelte/icons/cloud-lightning';

	let { symbol, class: className = 'size-5' }: { symbol?: string; class?: string } = $props();

	const KINDS: Record<WeatherKind, { icon: typeof Sun; label: () => string }> = {
		clear: { icon: Sun, label: m.weather_kind_clear },
		fair: { icon: CloudSun, label: m.weather_kind_fair },
		cloudy: { icon: Cloud, label: m.weather_kind_cloudy },
		fog: { icon: CloudFog, label: m.weather_kind_fog },
		rain: { icon: CloudRain, label: m.weather_kind_rain },
		snow: { icon: Snowflake, label: m.weather_kind_snow },
		thunder: { icon: CloudLightning, label: m.weather_kind_thunder }
	};
	const kind = $derived(weatherKind(symbol));
</script>

{#if kind}
	{@const { icon: Icon, label } = KINDS[kind]}
	<Icon class={className} aria-label={label()} role="img" />
{/if}
