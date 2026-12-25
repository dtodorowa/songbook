import { error } from "@sveltejs/kit";
import type { SharedShow } from "$lib/utils/shared-show";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ params, fetch, depends }) => {
  depends("songbook:shared-show");
  const response = await fetch(`/api/shared/${encodeURIComponent(params.id)}`);
  if (response.status === 404) error(404, "This karaoke isn't shared.");
  if (!response.ok) error(response.status, "The karaoke didn't load. Try again in a minute.");
  const show: SharedShow = await response.json();
  return { show };
};
