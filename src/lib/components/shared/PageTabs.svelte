<script lang="ts" generics="Value extends string">
  import { cn } from "$lib/utils";
  import { PRESS_FLAT } from "$lib/utils/press";

  // Tabs that switch what a page shows, from tandabase's PanelTabs. A segmented
  // toggle flips a setting; these change the content, so they sit on a hairline
  // with the open one underlined in the accent.
  type Option = { value: Value; label: string; count?: number };
  type Props = {
    options: Option[];
    value: Value;
    onchange: (value: Value) => void;
    label: string;
    /** Prefix for the tab and panel ids, so a panel can name its tab. */
    idPrefix: string;
    class?: string;
  };
  let { options, value, onchange, label, idPrefix, class: className }: Props = $props();
</script>

<div
  class={cn(
    "no-scrollbar flex gap-6 overflow-x-auto border-b border-black/10 dark:border-white/10",
    className
  )}
  role="tablist"
  aria-label={label}
>
  {#each options as option (option.value)}
    {@const active = value === option.value}
    <button
      type="button"
      role="tab"
      id="{idPrefix}-tab-{option.value}"
      aria-controls="{idPrefix}-panel-{option.value}"
      aria-selected={active}
      onclick={() => onchange(option.value)}
      class={cn(
        "relative -mb-px shrink-0 cursor-pointer border-none bg-transparent pt-1 pb-3 text-base whitespace-nowrap",
        PRESS_FLAT,
        active ? "font-semibold text-ink" : "text-ink-muted hover:text-ink"
      )}
    >
      <span class="inline-flex items-center gap-1.5">
        {option.label}
        {#if option.count}
          <span
            class={cn(
              "rounded-full px-1.5 text-sm tabular-nums",
              active ? "bg-accent-purple/15 text-accent-purple" : "bg-ink/[0.07] text-ink-faint"
            )}
          >
            {option.count}
          </span>
        {/if}
      </span>
      {#if active}
        <span
          class="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-accent-purple"
          aria-hidden="true"
        ></span>
      {/if}
    </button>
  {/each}
</div>
