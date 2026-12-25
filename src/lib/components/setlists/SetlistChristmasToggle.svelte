<script lang="ts">
  import SegmentedToggle from "$lib/components/shared/SegmentedToggle.svelte";

  type Props = { on: boolean; onChange: (on: boolean) => void };
  let { on, onChange }: Props = $props();
</script>

<section class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
  <div>
    <h2 class="m-0 font-serif text-2xl text-ink">Christmas karaoke</h2>
    <p class="mt-1 text-base text-ink-muted">
      Lights and Christmas colours while you sing, whatever mode the app is in.
    </p>
  </div>
  <SegmentedToggle
    label="Christmas karaoke"
    options={[
      { value: "on", label: "On" },
      { value: "off", label: "Off" },
    ]}
    value={on ? "on" : "off"}
    onchange={(value) => onChange(value === "on")}
  />
</section>
