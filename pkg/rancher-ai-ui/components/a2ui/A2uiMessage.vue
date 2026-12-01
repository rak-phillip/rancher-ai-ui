<script setup lang="ts">
import { watch, type PropType } from 'vue';
import { useStore } from 'vuex';
import { Banner } from '@components/Banner';
import type { ActionPayload } from '@a2ui/web_core/state';
import { A2uiSurface, useA2uiSession } from '@a2ui-demo/a2ui-vue';
import { dashboardVueCatalog, provideLiveResourceStatus, rancherVueCatalog } from '@a2ui-demo/rancher-catalog';
import { Message, Role } from '../../types';
import { createStoreResourceResolver } from './store-resource-status';

const props = defineProps({
  messages: {
    type:    Array as PropType<unknown[]>,
    default: () => [],
  },
  disabled: {
    type:    Boolean,
    default: false,
  },
});

const emit = defineEmits(['send:message']);

// ResourceSummary shows the store's live status instead of the numbers the agent wrote.
provideLiveResourceStatus(createStoreResourceResolver(useStore()));

const session = useA2uiSession({
  catalogs: [rancherVueCatalog, dashboardVueCatalog],
  onAction(action: ActionPayload) {
    if (props.disabled) {
      return;
    }

    const message: Message = {
      role:           Role.User,
      summaryContent: action.name,
      messageContent: `<a2ui-action>${ JSON.stringify(action) }</a2ui-action>`,
    };

    emit('send:message', message);
  },
});

let processed = 0;

// Messages only ever grow while the agent streams; apply each one once.
watch(() => props.messages.length, (length) => {
  if (length > processed) {
    session.process(props.messages.slice(processed));
    processed = length;
  }
}, { immediate: true });
</script>

<template>
  <div
    class="a2ui-message"
    :class="{ 'a2ui-message-disabled': props.disabled }"
    data-testid="rancher-ai-ui-a2ui-message"
  >
    <A2uiSurface
      v-for="surface in session.surfaces.value"
      :key="surface.id"
      :surface="surface"
      :catalogs="session.catalogs"
    />
    <Banner
      v-if="session.errors.value.length"
      color="warning"
    >
      {{ session.errors.value.map((e) => `${ e.code }: ${ e.message }`).join('\n') }}
    </Banner>
  </div>
</template>

<style lang="scss" scoped>
.a2ui-message {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.a2ui-message-disabled {
  pointer-events: none;
  opacity: 0.6;
}
</style>
