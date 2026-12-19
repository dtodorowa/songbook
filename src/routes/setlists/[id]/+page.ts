import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ params, parent }) => {
  const { setlists } = await parent();
  const setlist = setlists.find((candidate) => candidate.id === params.id);
  if (!setlist) error(404, "That setlist isn't here.");
  return { setlist };
};
