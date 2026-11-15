<script lang="ts">
	import Home from '../+page.svelte';
	// Same load as the landing (re-exported in +page.server.ts).
	import type { PageData } from '../$types';

	let { data }: { data: PageData } = $props();
</script>

<Home {data} />
