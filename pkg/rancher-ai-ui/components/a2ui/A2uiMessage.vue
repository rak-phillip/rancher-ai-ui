<script setup lang="ts">
import {
  computed, nextTick, ref, toRaw, watch, type PropType
} from 'vue';
import { useStore } from 'vuex';
import { useI18n } from '@shell/composables/useI18n';
import { Banner } from '@components/Banner';
import type { ActionPayload } from '@a2ui/web_core/state';
import { A2uiSurface, useA2uiSession } from '@a2ui-demo/a2ui-vue';
import {
  A2uiHostDialogs, A2uiRolloutCard, A2uiSaveView, DEMO_INGRESS_DOMAIN, useDashboardA2uiHost
} from '@a2ui-demo/host';
import { ContextTag, Message, Role } from '../../types';
import { repairPrompt, shouldRequestRepair } from './repair';

const props = defineProps({
  messages: {
    type:    Array as PropType<unknown[]>,
    default: () => [],
  },
  disabled: {
    type:    Boolean,
    default: false,
  },
  // The agent finished this answer, so no more blocks will arrive.
  completed: {
    type:    Boolean,
    default: false,
  },
});

const emit = defineEmits(['send:message']);

const store = useStore();
const { t } = useI18n(store);

const contextNamespace = computed(() => (store.getters['rancher-ai-ui/context/all'] || []).find((c: { tag: string }) => c.tag === ContextTag.NAMESPACE)?.value);

const saveNamespace = computed(() => {
  if (contextNamespace.value) {
    return String(contextNamespace.value);
  }
  for (const m of props.messages) {
    const components = (m as { updateComponents?: { components?: { namespace?: unknown }[] } })?.updateComponents?.components ?? [];
    const found = components.find((c) => typeof c.namespace === 'string' && c.namespace.trim());

    if (found) {
      return String(found.namespace);
    }
  }

  return undefined;
});

// Shared with the demo page: catalogs, live status, and the write gate (review_change and
// review_create open Dashboard's own dry-run review in the browser instead of reaching the agent).
const host = useDashboardA2uiHost({
  namespace:     () => contextNamespace.value,
  ingressDomain: DEMO_INGRESS_DOMAIN,
});

const session = useA2uiSession({
  catalogs: host.catalogs,
  onAction(action: ActionPayload) {
    if (props.disabled || host.onAction(action)) {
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

const repairRequested = ref(false);

// Until the agent validates its own output (see the design note), send a rejected surface back once.
watch(() => props.completed, async(completed) => {
  if (!completed) {
    return;
  }
  // Resolver errors, such as an unknown component, appear once the surface renders.
  await nextTick();

  const errors = session.errors.value;

  if (shouldRequestRepair(toRaw(props.messages), errors.length)) {
    repairRequested.value = true;

    const message: Message = {
      role:           Role.User,
      summaryContent: t('ai.a2ui.repair.summary'),
      messageContent: repairPrompt(errors),
    };

    emit('send:message', message);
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
    <A2uiSaveView
      v-if="props.completed && session.surfaces.value.length && !session.errors.value.length"
      :host="host"
      :messages="props.messages"
      :namespace="saveNamespace"
      source="Liz"
    />
    <A2uiRolloutCard :host="host" />
    <A2uiHostDialogs :host="host" />
    <Banner
      v-if="session.errors.value.length"
      color="warning"
    >
      <p v-if="repairRequested">
        {{ t('ai.a2ui.repair.requested') }}
      </p>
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
