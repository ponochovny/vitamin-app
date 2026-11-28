<script setup lang="ts">
import { Toaster } from 'vue-sonner'
</script>

<template>
	<Toaster
		position="bottom-center"
		rich-colors
		close-button
		:visible-toasts="3"
		offset="16px"
	/>
</template>
