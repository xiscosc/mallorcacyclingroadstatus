<script lang="ts">
	import Home from '../../+page.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<!-- The landing page at its own path, so shared visits stand out in analytics. -->
<Home {data} />
